-- Ejecutar en el proyecto compartido, después de analytics-setup.sql y store-sandbox.sql.
begin;

alter table public.tajiri_test_boxes alter column months drop not null;
alter table public.tajiri_test_boxes add column if not exists frequency text
  check ((frequency is null and months is not null) or
         (frequency is not null and months is null and frequency in ('weekly','fortnightly','monthly')));

create index if not exists tajiri_test_charges_box_created
  on public.tajiri_test_charges(box, created_at desc, id desc);

create or replace function public.tajiri_admin_customers(p_search text, p_state text, p_page integer)
returns table(id uuid, email text, name text, city text, registered_at timestamptz, subscriptions jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.tajiri_admins a where a.user_id = auth.uid()) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_page is null or p_page < 0 or p_search is null or length(p_search) > 254
    or p_state is null or p_state not in ('','none','pending','active','failed','paused','cancelled') then
    raise exception 'Filtro inválido' using errcode = '22023';
  end if;

  return query
    with customers as (
      select u.id, u.email::text, nullif(trim(u.raw_user_meta_data->>'name'), '') as name,
        nullif(trim(u.raw_user_meta_data->>'city'), '') as city, u.created_at
      from auth.users u
      where u.deleted_at is null and u.email <> ''
        and (not exists (select 1 from public.tajiri_admins a where a.user_id = u.id)
          or exists (select 1 from public.tajiri_test_boxes b where b.customer = u.id))
        and (strpos(lower(u.email), lower(trim(p_search))) > 0
          or strpos(lower(u.raw_user_meta_data->>'name'), lower(trim(p_search))) > 0)
        and (p_state = ''
          or (p_state = 'none' and not exists (
            select 1 from public.tajiri_test_boxes b where b.customer = u.id))
          or exists (select 1 from public.tajiri_test_boxes b where b.customer = u.id and b.state = p_state))
      order by u.created_at desc, u.id
      limit 21 offset (p_page::bigint * 20)
    )
    select c.id, c.email, c.name, c.city, c.created_at,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', b.id, 'state', b.state, 'due_at', b.due_at, 'renewal_due', b.due_at <= now(), 'method', b.method,
          'amount', b.amount, 'months', b.months,
          'frequency', to_jsonb(b)->>'frequency',
          'packages', (select string_agg(i->>'name', ', ' order by pos)
            from jsonb_array_elements(b.items) with ordinality as item(i,pos)),
          'approved_count', (select count(*) from public.tajiri_test_charges ch
            where ch.box = b.id and ch.status = 'APPROVED'),
          'last_charge', (select ch.status from public.tajiri_test_charges ch
            where ch.box = b.id order by ch.created_at desc, ch.id desc limit 1)
        ) order by b.created_at desc, b.id)
        from public.tajiri_test_boxes b where b.customer = c.id
      ), '[]'::jsonb)
    from customers c order by c.created_at desc, c.id;
end $$;

revoke all on function public.tajiri_admin_customers(text,text,integer) from public,anon,authenticated;
grant execute on function public.tajiri_admin_customers(text,text,integer) to authenticated;
commit;
