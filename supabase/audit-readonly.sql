-- Solo consultas; no altera datos ni permisos. Ejecutar en SQL Editor tras la migración.
select has_function_privilege('anon','public.tajiri_record_view(text,boolean)','EXECUTE') as anon_can_increment,
       has_function_privilege('authenticated','public.tajiri_record_view(text,boolean)','EXECUTE') as authenticated_can_increment,
       has_function_privilege('service_role','public.tajiri_record_view(text,boolean)','EXECUTE') as server_can_increment,
       has_function_privilege('anon','public.tajiri_analytics_summary(integer)','EXECUTE') as anon_can_read_summary;
-- Esperado: false, false, true, false.
select tablename, policyname, roles, cmd, qual, with_check from pg_policies
where schemaname = 'public' and tablename in ('gallery','tajiri_admins','tajiri_analytics_daily') order by tablename, policyname;
-- Revisa si subsisten permisos de escritura de un administrador anterior; no se eliminan automáticamente.
select has_table_privilege('anon','public.gallery','SELECT') as gallery_public_read;

-- Checkpoint 56: verificar RLS y privilegios efectivos (incluidos permisos heredados).
-- Todos los resultados *_write deberían ser false para los roles del navegador;
-- si otra aplicación usa gallery para escribir, revisar antes de revocar.
select c.relname as tabla, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('gallery','tajiri_admins','tajiri_analytics_daily');
select r.rolname as rol,c.relname as tabla,
       has_table_privilege(r.oid,c.oid,'SELECT') as can_read,
       has_table_privilege(r.oid,c.oid,'INSERT') as can_insert,
       has_table_privilege(r.oid,c.oid,'UPDATE') as can_update,
       has_table_privilege(r.oid,c.oid,'DELETE') as can_delete,
       has_table_privilege(r.oid,c.oid,'TRUNCATE') as can_truncate
from pg_class c join pg_namespace n on n.oid=c.relnamespace
cross join pg_roles r
where n.nspname='public' and c.relname in ('gallery','tajiri_admins','tajiri_analytics_daily')
and r.rolname in ('anon','authenticated') order by c.relname,r.rolname;
-- Detecta funciones SECURITY DEFINER de esquemas públicos y permisos de ejecución.
select p.oid::regprocedure::text as funcion,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prosecdef order by 1;
