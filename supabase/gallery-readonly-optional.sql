-- OPCIONAL: ejecutar solo si ninguna otra aplicación necesita escribir gallery con anon/authenticated.
-- No elimina fotos ni políticas. La lectura sigue dependiendo de las políticas SELECT existentes.
begin;
alter table public.gallery enable row level security;
revoke insert, update, delete, truncate, references, trigger on table public.gallery from public, anon, authenticated;
commit;
