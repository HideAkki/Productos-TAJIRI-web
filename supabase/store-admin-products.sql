-- Ejecutar en el mismo proyecto de Supabase que analytics-setup.sql.
begin;
create table if not exists public.tajiri_test_catalog_products (
  id text primary key,
  name text not null check (length(trim(name)) between 1 and 80),
  category text not null check (length(trim(category)) between 1 and 60),
  description text not null check (length(trim(description)) between 1 and 1000),
  image text not null,
  variants jsonb not null check (jsonb_typeof(variants)='array' and jsonb_array_length(variants) between 1 and 20),
  revision integer not null check (revision > 0),
  archived boolean not null default false
);
alter table public.tajiri_test_catalog_products enable row level security;
revoke all on public.tajiri_test_catalog_products from public, anon, authenticated;
grant select, insert, update on public.tajiri_test_catalog_products to service_role;
grant select on public.tajiri_admins to service_role;
commit;
