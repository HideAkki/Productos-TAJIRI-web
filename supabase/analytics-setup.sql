-- Tajiri: estadísticas agregadas, sin modificar public.gallery.
begin;
create table if not exists public.tajiri_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.tajiri_admins enable row level security;
revoke all on table public.tajiri_admins from public, anon, authenticated;
grant select on table public.tajiri_admins to authenticated;
drop policy if exists tajiri_admin_read_self on public.tajiri_admins;
create policy tajiri_admin_read_self on public.tajiri_admins for select to authenticated using (user_id = (select auth.uid()));
create table if not exists public.tajiri_analytics_daily (
  day date not null,
  path text not null,
  views bigint not null default 0 check (views >= 0),
  entries bigint not null default 0 check (entries >= 0 and entries <= views),
  primary key(day,path)
);
alter table public.tajiri_analytics_daily enable row level security;
revoke all on table public.tajiri_analytics_daily from public, anon, authenticated;
grant select on table public.tajiri_analytics_daily to authenticated;
drop policy if exists tajiri_analytics_admin_read on public.tajiri_analytics_daily;
create policy tajiri_analytics_admin_read on public.tajiri_analytics_daily for select to authenticated using (exists(select 1 from public.tajiri_admins a where a.user_id = (select auth.uid())));
-- Only increments fixed known paths. No raw events, identifiers or IPs stored.
create or replace function public.tajiri_record_view(p_path text,p_entry boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_entry is null or p_path is null or p_path not in ('/','/productos','/nuestra-historia','/galeria','/portafolio','/blog','/campanas/chakula','/campanas/chakula-cacao','/campanas/chakula-cafe','/campanas/imara-asili','/campanas/leactiva','/campanas/masa-arepas','/campanas/sara-dulce','/campanas/su-kukayo','/campanas/yogurt-griego','/campanas/yogurt-griego-bebible') then
    raise exception 'Ruta inválida' using errcode = '22023';
  end if;
  insert into public.tajiri_analytics_daily as d(day,path,views,entries)
  values ((now() at time zone 'America/Bogota')::date,p_path,1,case when p_entry then 1 else 0 end)
  on conflict(day,path) do update set views = d.views + 1, entries = d.entries + excluded.entries;
end;
$$;
revoke all on function public.tajiri_record_view(text,boolean) from public,anon,authenticated;
grant execute on function public.tajiri_record_view(text,boolean) to service_role;
create or replace function public.tajiri_analytics_summary(p_days integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare last_day date := (now() at time zone 'America/Bogota')::date;
first_day date;
result jsonb;
begin
  if not exists(select 1 from public.tajiri_admins a where a.user_id = (select auth.uid())) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_days is null or p_days not in (7,30,90) then raise exception 'Periodo inválido' using errcode = '22023'; end if;
  first_day := last_day - (p_days - 1);
  with selected as (select * from public.tajiri_analytics_daily where day between first_day and last_day),
  daily as (select (first_day + n)::date as day, coalesce(sum(s.views),0) as views, coalesce(sum(s.entries),0) as entries from generate_series(0,p_days-1) as g(n) left join selected s on s.day = first_day + n group by n),
  pages as (select path,sum(views) as views,sum(entries) as entries from selected group by path)
  select jsonb_build_object('views',coalesce((select sum(views) from selected),0),'entries',coalesce((select sum(entries) from selected),0), 'today',last_day,'days',coalesce((select jsonb_agg(to_jsonb(daily) order by day) from daily),'[]'::jsonb),'pages',coalesce((select jsonb_agg(to_jsonb(pages) order by views desc,path) from pages),'[]'::jsonb)) into result;
  return result;
end;
$$;
revoke all on function public.tajiri_analytics_summary(integer) from public,anon,authenticated;
grant execute on function public.tajiri_analytics_summary(integer) to authenticated;
commit;
-- Si no tienes administrador, crea usuario en Auth y ejecuta aparte:
-- insert into public.tajiri_admins(user_id) values ('UUID_REAL_DEL_USUARIO') on conflict do nothing;
