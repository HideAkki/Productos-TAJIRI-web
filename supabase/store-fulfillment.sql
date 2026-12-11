-- Aplicar después de store-sandbox.sql y store-admin-orders.sql.
begin;
create table if not exists public.tajiri_test_delivery_days(day date primary key);
alter table public.tajiri_test_delivery_days enable row level security;
revoke all on public.tajiri_test_delivery_days from public, anon, authenticated;
grant select,insert,update,delete on public.tajiri_test_delivery_days to service_role;

alter table public.tajiri_test_boxes
  add column if not exists first_day date,
  add column if not exists delivery_day date,
  add column if not exists changes jsonb not null default '{}',
  add column if not exists revision bigint not null default 0,
  add column if not exists retry_at timestamptz;
alter table public.tajiri_test_boxes drop constraint if exists tajiri_test_boxes_state_check;
alter table public.tajiri_test_boxes add check(state in ('pending','active','failed','paused','cancelled'));
update public.tajiri_test_boxes set first_day=(created_at at time zone 'America/Bogota')::date,
  delivery_day=(due_at at time zone 'America/Bogota')::date where first_day is null;
alter table public.tajiri_test_orders add column if not exists delivery_day date;
grant select,update(delivery) on public.tajiri_test_orders to service_role;
alter table public.tajiri_test_charges add column if not exists notice text, add column if not exists delivery_day date;
update public.tajiri_test_charges c set delivery_day=b.delivery_day from public.tajiri_test_boxes b
 where c.box=b.id and c.due_at=b.due_at and c.delivery_day is null;
create unique index if not exists tajiri_charge_delivery_day on public.tajiri_test_charges(box,delivery_day)
 where status in ('PENDING','APPROVED');

create or replace function public.tajiri_test_start_delivery() returns trigger language plpgsql set search_path='' as $$
begin
  if lower(trim(coalesce(new.delivery->>'city',''))) not in ('bucaramanga','floridablanca','girón','giron','piedecuesta') then
    raise exception 'La dirección está fuera de cobertura.' using errcode='PT400'; end if;
  if new.amount < 5000000 then raise exception 'El mínimo por entrega es de $50.000.' using errcode='PT400'; end if;
  if new.first_day is null or new.first_day <= (now() at time zone 'America/Bogota')::date then
    raise exception 'Elige una fecha futura.' using errcode='PT400'; end if;
  perform 1 from public.tajiri_test_delivery_days where day=new.first_day for key share;
  if not found then raise exception 'La fecha ya no está habilitada. Elige otra.' using errcode='PT409'; end if;
  new.delivery_day:=new.first_day;
  return new;
end $$;
drop trigger if exists tajiri_check_start on public.tajiri_test_boxes;
create trigger tajiri_check_start before insert on public.tajiri_test_boxes for each row execute function public.tajiri_test_start_delivery();

create or replace function public.tajiri_test_next_day(d date,anchor_day date,freq text,months integer)
returns date language sql immutable set search_path='' as $$
 select case freq when 'weekly' then d+7 when 'fortnightly' then d+15 else
   (start_month + least(extract(day from anchor_day)::integer,extract(day from (start_month + interval '1 month - 1 day'))::integer)-1) end
 from (select (date_trunc('month',d::timestamp)+make_interval(months=>coalesce(months,1)))::date as start_month) m
$$;

create or replace function public.tajiri_test_make_order() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.tajiri_test_orders(id,box,email,delivery,items,amount,method,delivery_day)
    select new.id,b.id,b.email,b.delivery,b.items,b.amount,b.method,b.delivery_day
    from public.tajiri_test_boxes b where b.id=new.box on conflict(id) do nothing;
  return new;
end $$;

create or replace function public.tajiri_test_claim(p_box uuid,p_manual boolean)
returns uuid language plpgsql set search_path='' as $$
declare b public.tajiri_test_boxes; c public.tajiri_test_charges;
begin
  select * into b from public.tajiri_test_boxes where id=p_box for update;
  if not found or b.state in ('cancelled','paused') or b.due_at>now() or (not p_manual and b.method<>'card') then return null; end if;
  -- Older contracts without item prices or coverage must be reviewed before charging again.
  if b.amount<5000000 or lower(trim(coalesce(b.delivery->>'city',''))) not in ('bucaramanga','floridablanca','girón','giron','piedecuesta')
    or not jsonb_path_exists(b.items,'$[*].contents[*].unitPrice')
    or jsonb_path_exists(b.items,'$[*].contents[*] ? (!exists (@.unitPrice))') then return null; end if;
  select * into c from public.tajiri_test_charges where box=b.id and delivery_day=b.delivery_day and status in ('PENDING','APPROVED') for update;
  if found then
    if c.status='APPROVED' or c.processor_id is not null or c.lease_until>now() then return null; end if;
    update public.tajiri_test_charges set lease_until=now()+interval '2 minutes' where id=c.id;
    return c.id;
  end if;
  if (b.retry_at>now() and not p_manual) or
    (select count(*) from public.tajiri_test_charges where box=b.id and delivery_day=b.delivery_day)>=3 then return null; end if;
  insert into public.tajiri_test_charges(box,due_at,delivery_day,lease_until) values(b.id,b.due_at,b.delivery_day,now()+interval '2 minutes') returning id into c.id;
  return c.id;
end $$;

create or replace function public.tajiri_test_settle(p_ref uuid,p_tx text,p_status text,p_amount bigint,p_method text)
returns void language plpgsql set search_path='' as $$
declare b public.tajiri_test_boxes; c public.tajiri_test_charges; following date; attempts integer;
begin
  select bx.* into b from public.tajiri_test_boxes bx join public.tajiri_test_charges ch on ch.box=bx.id where ch.id=p_ref for update of bx;
  if not found then return; end if;
  select * into strict c from public.tajiri_test_charges where id=p_ref for update;
  if c.processor_id is not null and c.processor_id<>p_tx then raise exception 'Invalid transaction'; end if;
  if c.status<>'PENDING' then return; end if;
  if b.amount<>p_amount or b.method<>p_method or p_status not in ('APPROVED','DECLINED','ERROR','VOIDED','PENDING') then raise exception 'Invalid payment'; end if;
  select count(*) into attempts from public.tajiri_test_charges where box=b.id and delivery_day=c.delivery_day;
  update public.tajiri_test_charges set processor_id=p_tx,status=p_status,
    notice=case when p_status in ('DECLINED','ERROR','VOIDED') then
      format('No se aprobó el pago de la entrega del %s. Intento %s de 3. %s',b.delivery_day,attempts,
       case when attempts>=3 then 'Se agotaron los intentos para esta entrega.' when b.method='pse' then 'Puedes autorizar otro pago PSE desde tu perfil.' else 'Podrás reintentar desde tu perfil.' end) end
    where id=c.id;
  if b.state='cancelled' or p_status='PENDING' then return; end if;
  if p_status='APPROVED' then
    following:=public.tajiri_test_next_day(b.delivery_day,b.first_day,b.frequency,b.months);
    while following <= (now() at time zone 'America/Bogota')::date loop
      following:=public.tajiri_test_next_day(following,b.first_day,b.frequency,b.months);
    end loop;
    update public.tajiri_test_boxes set state=coalesce(b.changes->>'state','active'), delivery_day=following,
      due_at=following::timestamp at time zone 'America/Bogota',retry_at=null,revision=revision+1,
      items=coalesce(changes->'items',items), amount=coalesce((changes->>'amount')::bigint,amount),
      delivery=coalesce(changes->'delivery',delivery),changes='{}' where id=b.id;
  else
    update public.tajiri_test_boxes set state=case when attempts>=3 then coalesce(changes->>'state','failed') else 'failed' end,
      retry_at=case when attempts<3 then now()+interval '1 hour' else 'infinity'::timestamptz end,revision=revision+1 where id=b.id;
  end if;
end $$;

create or replace function public.tajiri_test_change(p_customer uuid,p_box uuid,p_action text,p_data jsonb,p_revision bigint)
returns text language plpgsql set search_path='' as $$
declare b public.tajiri_test_boxes; later boolean; patch jsonb; next_day date; has_claim boolean; paid_before boolean;
begin
  select * into b from public.tajiri_test_boxes where id=p_box and customer=p_customer for update;
  if not found then raise exception 'Suscripción no encontrada.' using errcode='PT404'; end if;
  if p_revision is not null and p_revision<>b.revision then raise exception 'La suscripción cambió. Actualiza tu perfil.' using errcode='PT409'; end if;
  if b.state='cancelled' then raise exception 'La suscripción está cancelada.' using errcode='PT409'; end if;
  select exists(select 1 from public.tajiri_test_charges where box=b.id and delivery_day=b.delivery_day and status='PENDING') into has_claim;
  later:=has_claim or (b.state<>'paused' and not (p_action in ('pause','cancel') and b.state='failed') and
    b.delivery_day::timestamp at time zone 'America/Bogota' < now()+interval '72 hours'
    and b.amount>=5000000 and jsonb_path_exists(b.items,'$[*].contents[*].unitPrice'));
  if p_action='resume' then
    if b.changes->>'state'='paused' and b.state<>'paused' then
      update public.tajiri_test_boxes set changes=changes-'state',revision=revision+1 where id=b.id;
    elsif b.state='paused' then
      next_day:=b.delivery_day;
      if (select count(*) from public.tajiri_test_charges where box=b.id and delivery_day=b.delivery_day)>=3 then
        next_day:=public.tajiri_test_next_day(next_day,b.first_day,b.frequency,b.months);
      end if;
      while next_day::timestamp at time zone 'America/Bogota'<now()+interval '72 hours' loop
        next_day:=public.tajiri_test_next_day(next_day,b.first_day,b.frequency,b.months);
      end loop;
      select exists(select 1 from public.tajiri_test_charges where box=b.id and status='APPROVED') into paid_before;
      update public.tajiri_test_boxes set state=case when paid_before then 'active' else 'pending' end,delivery_day=next_day,
        due_at=case when paid_before then next_day::timestamp at time zone 'America/Bogota' else now() end,
        retry_at=null,items=coalesce(changes->'items',items),amount=coalesce((changes->>'amount')::bigint,amount),
        delivery=coalesce(changes->'delivery',delivery),changes='{}',revision=revision+1 where id=b.id;
    else raise exception 'La suscripción no está pausada.' using errcode='PT409'; end if;
    return 'Reactivación guardada.';
  elsif p_action in ('pause','cancel') then patch:=jsonb_build_object('state',case p_action when 'pause' then 'paused' else 'cancelled' end);
  elsif p_action='delivery' then patch:=jsonb_build_object('delivery',p_data);
  elsif p_action='items' and (p_data->>'amount')::bigint>=5000000 then patch:=p_data;
  else raise exception 'Cambio inválido.' using errcode='PT400'; end if;
  if later then
    update public.tajiri_test_boxes set changes=changes||patch,revision=revision+1 where id=b.id;
    return 'Cambio programado para la entrega siguiente.';
  end if;
  update public.tajiri_test_boxes set state=coalesce(patch->>'state',state),items=coalesce(patch->'items',items),
    amount=coalesce((patch->>'amount')::bigint,amount),delivery=coalesce(patch->'delivery',delivery),
    changes=changes-array(select jsonb_object_keys(patch)),revision=revision+1 where id=b.id;
  return 'Cambio guardado para la próxima entrega sin cobrar.';
end $$;
revoke all on function public.tajiri_test_change(uuid,uuid,text,jsonb,bigint), public.tajiri_test_start_delivery() from public,anon,authenticated;
grant execute on function public.tajiri_test_change(uuid,uuid,text,jsonb,bigint) to service_role;

create or replace function public.tajiri_test_change_address(p_customer uuid,p_delivery jsonb)
returns text language plpgsql set search_path='' as $$
declare b uuid; result text; postponed boolean:=false;
begin
 for b in select id from public.tajiri_test_boxes where customer=p_customer and state<>'cancelled' order by id for update loop
   result:=public.tajiri_test_change(p_customer,b,'delivery',p_delivery,null);
   postponed:=postponed or result like 'Cambio programado%';
 end loop;
 update public.tajiri_test_orders o set delivery=p_delivery from public.tajiri_test_boxes bx
   where bx.id=o.box and bx.customer=p_customer and o.state in ('pending','preparing')
   and o.delivery_day::timestamp at time zone 'America/Bogota'>=now()+interval '72 hours';
 return case when postponed then 'Dirección guardada. Las entregas dentro del plazo de 72 horas conservan su dirección.' else 'Dirección de entrega guardada.' end;
end $$;
revoke all on function public.tajiri_test_change_address(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.tajiri_test_change_address(uuid,jsonb) to service_role;
commit;
