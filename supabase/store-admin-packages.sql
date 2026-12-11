-- Ejecutar después de analytics-setup.sql en el proyecto compartido.
begin;
create table if not exists public.tajiri_test_catalog_packages (
  id text primary key,
  name text not null check (length(trim(name)) between 1 and 80),
  contents jsonb not null check (jsonb_typeof(contents)='array' and jsonb_array_length(contents)>0),
  revision integer not null check (revision > 0),
  archived boolean not null default false
);
alter table public.tajiri_test_catalog_packages enable row level security;
revoke all on public.tajiri_test_catalog_packages from public, anon, authenticated;
grant select, insert, update on public.tajiri_test_catalog_packages to service_role;
grant select on public.tajiri_admins to service_role;
commit;
