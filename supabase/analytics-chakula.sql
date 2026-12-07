-- Añade la landing combinada sin tocar datos ni permisos de lectura.
begin;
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
commit;
