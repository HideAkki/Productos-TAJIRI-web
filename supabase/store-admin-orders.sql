-- Ejecutar después de analytics-setup.sql y store-sandbox.sql en el proyecto compartido.
begin;

create table if not exists public.tajiri_test_orders (
  id uuid primary key references public.tajiri_test_charges(id),
  box uuid not null references public.tajiri_test_boxes(id),
  created_at timestamptz not null default now(),
  email text not null,
  delivery jsonb not null,
  items jsonb not null,
  amount bigint not null,
  method text not null,
  state text not null default 'pending' check (state in ('pending','preparing','shipped','delivered'))
);
create index if not exists tajiri_test_orders_queue on public.tajiri_test_orders(state,created_at desc,id);
alter table public.tajiri_test_orders enable row level security;
revoke all on public.tajiri_test_orders from public,anon,authenticated;
grant select on public.tajiri_test_orders to authenticated;
drop policy if exists tajiri_orders_admin_read on public.tajiri_test_orders;
create policy tajiri_orders_admin_read on public.tajiri_test_orders
  for select to authenticated using (exists (
    select 1 from public.tajiri_admins a where a.user_id = (select auth.uid())
  ));

-- Snapshot delivery and package contents once for each approved installment.
create or replace function public.tajiri_test_make_order() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tajiri_test_orders(id,box,email,delivery,items,amount,method)
    select new.id,b.id,b.email,b.delivery,b.items,b.amount,b.method
    from public.tajiri_test_boxes b where b.id=new.box
    on conflict(id) do nothing;
  return new;
end $$;
revoke all on function public.tajiri_test_make_order() from public,anon,authenticated;
drop trigger if exists tajiri_order_on_approval on public.tajiri_test_charges;
create trigger tajiri_order_on_approval after insert or update of status on public.tajiri_test_charges
  for each row when (new.status='APPROVED') execute function public.tajiri_test_make_order();

-- For historical charges, only the delivery data currently saved on the box is available.
insert into public.tajiri_test_orders(id,box,created_at,email,delivery,items,amount,method)
  select c.id,b.id,c.created_at,b.email,b.delivery,b.items,b.amount,b.method
  from public.tajiri_test_charges c join public.tajiri_test_boxes b on b.id=c.box
  where c.status='APPROVED' on conflict(id) do nothing;

create or replace function public.tajiri_admin_advance_order(p_id uuid,p_to text) returns void
language plpgsql security definer set search_path = '' as $$
declare current_state text;
begin
  if not exists(select 1 from public.tajiri_admins a where a.user_id=(select auth.uid())) then
    raise exception 'No autorizado' using errcode='42501';
  end if;
  select o.state into strict current_state from public.tajiri_test_orders o where o.id=p_id for update;
  if current_state=p_to then return; end if;
  if p_to is null or (case current_state when 'pending' then 'preparing' when 'preparing' then 'shipped'
       when 'shipped' then 'delivered' end) is distinct from p_to then
    raise exception 'Actualiza el pedido antes de continuar' using errcode='PT409';
  end if;
  update public.tajiri_test_orders set state=p_to where id=p_id;
end $$;
revoke all on function public.tajiri_admin_advance_order(uuid,text) from public,anon,authenticated;
grant execute on function public.tajiri_admin_advance_order(uuid,text) to authenticated;
commit;
