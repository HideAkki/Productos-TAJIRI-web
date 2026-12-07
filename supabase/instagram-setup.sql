-- Run as postgres in Supabase SQL Editor after analytics-setup.sql.
-- Does not modify gallery, analytics or existing credentials.
begin;
create extension if not exists supabase_vault with schema vault;
create table if not exists public.tajiri_instagram_state (
  id integer primary key check(id=1), posts jsonb not null default '[]'::jsonb,
  last_sync timestamptz, last_attempt timestamptz, last_renewal timestamptz,
  expires_at timestamptz, status text not null default 'pending' check(status in ('pending','ready','error','reauthorize')),
  error_code text, lease_id uuid, lease_until timestamptz, token_saved_at timestamptz
);
insert into public.tajiri_instagram_state(id) values(1) on conflict do nothing;
alter table public.tajiri_instagram_state enable row level security;
revoke all on public.tajiri_instagram_state from public,anon,authenticated;
-- Only the worker can read the token. Never grant these RPCs to browser roles.
create or replace function public.tajiri_ig_claim() returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.tajiri_instagram_state%rowtype; v record; l uuid;
begin
 select * into s from public.tajiri_instagram_state where id=1 for update;
 if s.lease_until > now() then return null; end if;
 select id,decrypted_secret,updated_at into v from vault.decrypted_secrets where name='tajiri_instagram_token';
 if not found then update public.tajiri_instagram_state set status='pending',error_code='missing_token',last_attempt=now() where id=1; return null; end if;
 l:=gen_random_uuid();
 -- A manually replaced Vault secret invalidates previously known expiry.
 if s.token_saved_at is distinct from v.updated_at then
   update public.tajiri_instagram_state set last_renewal=null,expires_at=null,token_saved_at=v.updated_at where id=1;
   s.last_renewal:=null; s.expires_at:=null;
 end if;
 update public.tajiri_instagram_state set lease_id=l,lease_until=now()+interval '5 minutes',last_attempt=now() where id=1;
 return jsonb_build_object('lease',l,'token',v.decrypted_secret,'secret_id',v.id,'secret_updated_at',v.updated_at,
 'refresh',v.updated_at <= now()-interval '24 hours' and (s.last_renewal is null or s.last_renewal <= now()-interval '30 days' or s.expires_at <= now()+interval '25 days'));
end; $$;
create or replace function public.tajiri_ig_renew(p_lease uuid,p_secret_id uuid,p_secret_updated_at timestamptz,p_token text,p_expires integer) returns void
language plpgsql security definer set search_path='' as $$
declare vtime timestamptz;
begin
 perform 1 from public.tajiri_instagram_state where id=1 and lease_id=p_lease and lease_until>now() for update;
 if not found then raise exception 'Lease invalid'; end if;
 if p_token is null or length(p_token) not between 20 and 4096 or p_expires is null or p_expires not between 1 and 7776000 then raise exception 'Invalid renewal'; end if;
 -- Reject overwriting a manually rotated secret. Lock its row during the update.
 perform 1 from vault.secrets where id=p_secret_id and name='tajiri_instagram_token' and updated_at=p_secret_updated_at for update;
 if not found then raise exception 'Secret changed'; end if;
 perform vault.update_secret(p_secret_id,p_token);
 select updated_at into vtime from vault.secrets where id=p_secret_id;
 update public.tajiri_instagram_state set last_renewal=now(),expires_at=now()+make_interval(secs=>p_expires),token_saved_at=vtime where id=1;
end; $$;
create or replace function public.tajiri_ig_finish(p_lease uuid,p_posts jsonb,p_status text,p_error text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_status not in ('ready','error','reauthorize') or p_status is null or (p_posts is not null and (jsonb_typeof(p_posts)<>'array' or octet_length(p_posts::text)>500000)) then raise exception 'Invalid sync'; end if;
 update public.tajiri_instagram_state set posts=coalesce(p_posts,posts),last_sync=case when p_posts is not null then now() else last_sync end,status=p_status,error_code=left(p_error,80),lease_id=null,lease_until=null where id=1 and lease_id=p_lease and lease_until>now();
 if not found then raise exception 'Lease invalid'; end if;
end; $$;
create or replace function public.tajiri_ig_feed() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('posts',posts,'last_sync',last_sync,'status',status) from public.tajiri_instagram_state where id=1;
$$;
create or replace function public.tajiri_ig_status() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.tajiri_admins where user_id=(select auth.uid())) then raise exception 'No autorizado' using errcode='42501'; end if;
 return (select jsonb_build_object('status',status,'last_sync',last_sync,'last_attempt',last_attempt,'last_renewal',last_renewal,'expires_at',expires_at,'error_code',error_code,'count',jsonb_array_length(posts)) from public.tajiri_instagram_state where id=1);
end; $$;
revoke all on function public.tajiri_ig_claim(),public.tajiri_ig_renew(uuid,uuid,timestamptz,text,integer),public.tajiri_ig_finish(uuid,jsonb,text,text),public.tajiri_ig_feed(),public.tajiri_ig_status() from public,anon,authenticated;
grant execute on function public.tajiri_ig_claim(),public.tajiri_ig_renew(uuid,uuid,timestamptz,text,integer),public.tajiri_ig_finish(uuid,jsonb,text,text),public.tajiri_ig_feed() to service_role;
grant execute on function public.tajiri_ig_status() to authenticated;
commit;
