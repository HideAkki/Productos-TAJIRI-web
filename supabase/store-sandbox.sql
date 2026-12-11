-- Apply in the Supabase test project. Only the Next.js server writes billing state.
begin;
create table if not exists public.tajiri_test_boxes (
  id uuid primary key,
  customer uuid not null references auth.users(id),
  email text not null, delivery jsonb not null,
  items jsonb not null, months integer not null check(months in (1,2)),
  amount bigint not null check(amount > 0), method text not null check(method in ('card','pse')),
  acceptance text not null, personal_auth text not null, consent_at timestamptz not null default now(),
  source_id text, state text not null default 'pending' check(state in ('pending','active','failed','cancelled')),
  due_at timestamptz not null default now(), created_at timestamptz not null default now()
);
-- Earlier subscriptions store their agreed monthly or bimonthly interval in months.
-- New subscriptions use frequency. Applying this upgrade leaves existing due dates intact.
alter table public.tajiri_test_boxes alter column months drop not null;
alter table public.tajiri_test_boxes add column if not exists frequency text
  check ((frequency is null and months is not null) or
         (frequency is not null and months is null and frequency in ('weekly','fortnightly','monthly')));

create index if not exists tajiri_test_boxes_due on public.tajiri_test_boxes(state, method, due_at);
create index if not exists tajiri_test_boxes_customer on public.tajiri_test_boxes(customer);
create table if not exists public.tajiri_test_charges (
  id uuid primary key default gen_random_uuid(), box uuid not null references public.tajiri_test_boxes(id),
  due_at timestamptz not null, status text not null default 'PENDING', processor_id text unique,
  lease_until timestamptz not null, created_at timestamptz not null default now()
);
create unique index if not exists tajiri_test_one_charge on public.tajiri_test_charges(box,due_at)
  where status in ('PENDING','APPROVED');
alter table public.tajiri_test_boxes enable row level security;
alter table public.tajiri_test_charges enable row level security;
revoke all on public.tajiri_test_boxes, public.tajiri_test_charges from public, anon, authenticated;
grant select,insert,update on public.tajiri_test_boxes, public.tajiri_test_charges to service_role;

create or replace function public.tajiri_test_claim(p_box uuid, p_manual boolean)
returns uuid language plpgsql set search_path = '' as $$
declare b public.tajiri_test_boxes; c public.tajiri_test_charges;
begin
  select * into b from public.tajiri_test_boxes where id=p_box for update;
  if not found or b.state='cancelled' or b.due_at>now() then return null; end if;
  if not p_manual and (b.method<>'card' or b.state='failed') then return null; end if;
  select * into c from public.tajiri_test_charges where box=b.id and due_at=b.due_at and status in ('PENDING','APPROVED') for update;
  if found then
    if c.status='APPROVED' or c.processor_id is not null or c.lease_until>now() then return null; end if;
    update public.tajiri_test_charges set lease_until=now()+interval '2 minutes' where id=c.id;
    return c.id;
  end if;
  insert into public.tajiri_test_charges(box,due_at,lease_until)
  values(b.id,b.due_at,now()+interval '2 minutes') returning id into c.id;
  return c.id;
end $$;

create or replace function public.tajiri_test_settle(p_ref uuid,p_tx text,p_status text,p_amount bigint,p_method text)
returns void language plpgsql set search_path = '' as $$
declare b public.tajiri_test_boxes; c public.tajiri_test_charges;
begin
  select bx.* into b from public.tajiri_test_boxes bx join public.tajiri_test_charges ch on ch.box=bx.id
    where ch.id=p_ref for update of bx;
  if not found then return; end if;
  select * into strict c from public.tajiri_test_charges where id=p_ref for update;
  if b.amount<>p_amount or b.method<>p_method or p_status not in ('APPROVED','DECLINED','ERROR','VOIDED','PENDING')
    or (c.processor_id is not null and c.processor_id<>p_tx) then raise exception 'Invalid payment'; end if;
  if c.status<>'PENDING' then return; end if;
  update public.tajiri_test_charges set processor_id=p_tx,status=p_status where id=c.id;
  if b.state='cancelled' or p_status='PENDING' then return; end if;
  if p_status='APPROVED' then
    update public.tajiri_test_boxes set state='active',due_at=greatest(now(),c.due_at) +
      case b.frequency when 'weekly' then interval '7 days'
        when 'fortnightly' then interval '15 days'
        when 'monthly' then interval '1 month'
        else make_interval(months=>b.months) end where id=b.id;
  else
    update public.tajiri_test_boxes set state='failed' where id=b.id;
  end if;
end $$;
revoke all on function public.tajiri_test_claim(uuid,boolean), public.tajiri_test_settle(uuid,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.tajiri_test_claim(uuid,boolean), public.tajiri_test_settle(uuid,text,text,bigint,text) to service_role;
commit;

-- Private reusable recipes. Customer reads and writes go through the authenticated API.
begin;
create table if not exists public.tajiri_test_packages (
  id uuid primary key default gen_random_uuid(),
  customer uuid not null references auth.users(id) on delete cascade,
  name text not null check(length(trim(name)) between 1 and 80),
  contents jsonb not null check(jsonb_typeof(contents)='array' and jsonb_array_length(contents)>0),
  created_at timestamptz not null default now()
);
create index if not exists tajiri_test_packages_owner on public.tajiri_test_packages(customer,created_at desc);
alter table public.tajiri_test_packages enable row level security;
revoke all on public.tajiri_test_packages from public, anon, authenticated;
grant select,insert on public.tajiri_test_packages to service_role;
commit;
