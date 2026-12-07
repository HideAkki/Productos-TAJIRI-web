# Estadísticas de TAJIRI — Checkpoint 41

Se reemplazó el gestor de galería por un panel de audiencia de solo lectura en `/admin`. Conserva Supabase Auth y la lista de cuentas autorizadas `tajiri_admins`. No hay registro público ni operaciones de edición de contenido. La pantalla de login se renderiza desde el inicio; las estadísticas requieren JavaScript y una cuenta autorizada. La sesión está en memoria y se pierde al recargar.

## Activación
1. Mantén el archivo `.env.local` de tu instalación anterior (Supabase e Instagram). Añade `SUPABASE_SECRET_KEY=sb_secret_...` desde Settings > API Keys (clave secreta, nunca publicable). Sin esa clave el contador devuelve 503 y no registra visitas. No la compartas ni la añadas a `NEXT_PUBLIC_`.
2. En Supabase > SQL Editor ejecuta `supabase/analytics-setup.sql`. Crea tablas/funciones de analítica y permisos de lectura; no toca `public.gallery` ni sus políticas. Es idempotente. Si ejecutaste el SQL administrativo de versiones anteriores, sus políticas de galería permanecen tal como estaban; este cambio no las revierte ni borra cuentas o imágenes.
3. Si ya tienes una cuenta autorizada, úsala. Si no, crea una cuenta confirmada en Authentication > Users y ejecuta por separado `insert into public.tajiri_admins(user_id) values ('UUID_REAL_DEL_USUARIO') on conflict do nothing;` con su UID. No compartas contraseñas.
4. Reinicia `npm run dev`, visita Inicio, Productos, Blog y alguna campaña en el mismo navegador. Entra a `/admin`, inicia sesión y pulsa Actualizar. Deben aparecer los registros. Comprueba también que una cuenta no autorizada no puede consultar los datos (ni siquiera a través de REST).
5. Ejecuta `npm run build` antes de desplegar. Conserva las mismas variables de entorno en el servidor de producción. Las visitas locales también se registran si se usa la misma base; usa `TAJIRI_ANALYTICS_ENABLED=false` si no quieres registrarlas, o emplea un proyecto separado para pruebas si quieres evitar mezclar datos.

## Qué cuenta
- Vistas: una por carga o cambio de ruta pública. No cuentan `/admin`, recursos ni precargas. Las nueve campañas HTML incluyen el mismo script de medición. No se envían URLs de consulta, contenido de formularios, IP ni identificadores a la tabla.
- Entradas estimadas: primera página vista de la pestaña o después de 30 minutos sin una vista registrada. Guarda únicamente un timestamp en sessionStorage, no un identificador. No equivale a visitantes únicos; nuevas pestañas, bloqueadores, bots, errores de red y llamadas manipuladas pueden alterar las cifras. El RPC de registro solo permite el rol de servidor `service_role` tras ejecutar el SQL actualizado. El endpoint valida origen, rutas, formato y tamaño; limita a 180 eventos por minuto por proceso. Este límite no es global y un cliente no navegador puede falsificar cabeceras: no impide fraude de tráfico. No es analítica certificada ni sustituye GA4, Meta Pixel o Clarity.
- Día: America/Bogota. Periodos: 7, 30, 90 días, incluido hoy. Datos nuevos únicamente, sin importar datos previos. No hay datos de muestra en producción.
- Antes de publicar, incorpora esta medición y el uso de sessionStorage en el aviso de privacidad y configura el consentimiento si corresponde. La demo HTML es ilustrativa y no realiza solicitudes a Supabase.

## Verificación
El proyecto no tiene node_modules disponibles en el entorno de edición. No se ha ejecutado el build de Next ni la migración SQL en tu proyecto real. No se añadió ninguna dependencia.

## Actualización desde checkpoint 40
Vuelve a ejecutar el SQL actualizado: conserva datos y usuarios, pero revoca el acceso directo al contador para anon/authenticated. Primero configura la nueva clave en el servidor y coordina la publicación del código con la migración. No se necesita cambiar la clave pública ni el token de Instagram.

## Actualización Checkpoint 51
El consentimiento v2 exige `analytics` o `all` para el contador propio. La autorización de publicidad por sí sola no habilita el RPC. Véase META-51.md.

Checkpoint 52: Google Analytics 4 con consentimiento v3; consultar GA4-52.md.

Checkpoint 53: Microsoft Clarity y consentimiento v4 (sustituye v3 para todos los proveedores). Consultar CLARITY-53.md.

### Checkpoint 54

Atribución UTM y eventos de interés se envían a GA4 y Meta solo con el consentimiento correspondiente. Consultar `UTM-54.md`. Supabase continúa registrando exclusivamente los conteos agregados.
