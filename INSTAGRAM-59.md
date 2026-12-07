# TAJIRI — Instagram automático (Checkpoint 59)

## Antes de empezar
El Blog mantiene el modo directo del Checkpoint 58 hasta que `INSTAGRAM_SYNC_ENABLED=true`. No borres el token actual ni cambies otras variables durante la instalación. Usa un token de larga duración válido de Instagram Login (permiso instagram_business_basic). Confirma su vigencia en Meta. Un token revocado/caducado no puede renovarse; un token corto debe intercambiarse por uno largo antes de activar este sistema. Los tokens generados desde el panel pueden ser de larga duración, pero hay que verificarlo. La primera renovación se intenta tras 24 h desde que se guarda en Vault, luego cada 30 días o si faltan como máximo 25 días según la última expiración devuelta por Meta. La sincronización de medios corre cada hora al minuto 15 UTC. Supabase debe permanecer activo y el proyecto está sujeto a sus cuotas y disponibilidad.

## 1. SQL y permisos
En el proyecto de Supabase que ya usa Tajiri, abre SQL Editor. Ejecuta `supabase/instagram-setup.sql`. Requiere la tabla `public.tajiri_admins` del Analytics existente y la extensión Vault. No cambia la galería ni los recuentos. Comprueba que el rol anon y authenticated no tengan acceso a Vault (incluidas las funciones de gestión de secretos) ni a los RPC privados creados; revisa también los esquemas expuestos en Data API. Si los roles públicos tienen acceso, no cargues secretos hasta corregirlo. No se alteran permisos globales de otras aplicaciones automáticamente.

## 2. Crear los secretos de Vault
Desde el Dashboard abre Vault (busca Vault en el menú de base de datos / integraciones), añade tres secretos con estos nombres exactos:

- `tajiri_instagram_token`: el token de Instagram de larga duración que funciona ahora, sin comillas.
- `tajiri_ig_project_url`: la URL HTTPS base del proyecto Supabase (la de NEXT_PUBLIC_SUPABASE_URL), sin barra final.
- `tajiri_ig_cron_secret`: una cadena aleatoria privada de 64 caracteres hexadecimales. Genera una en tu terminal con `openssl rand -hex 32`; no la compartas. Guardar el mismo valor en Edge Function Secrets en el siguiente paso.

No uses el SQL Editor para pegar tokens reales, no muestres los valores en capturas, no los guardes en Git, no los imprimas con consultas. Vault cifra el token; solo roles privilegiados deben poder descifrarlo. La cola pg_net contiene temporalmente el secreto limitado a invocar la función; por eso no usamos la clave de servicio como autenticación de Cron.

## 3. Desplegar la Edge Function
En Supabase: Edge Functions > Deploy a new function > Via Editor (o el equivalente actual). Nombre `instagram-sync`. Reemplaza el contenido de `index.ts` por `supabase/functions/instagram-sync/index.ts` del proyecto. Despliega. En detalles de la función, desactiva Verify JWT; el worker valida su propio encabezado privado `x-tajiri-cron` antes de ejecutar cualquier consulta. No dejes el worker expuesto sin este control. Alternativa CLI: desde el proyecto, `npx supabase functions deploy instagram-sync --project-ref TU_PROJECT_REF --no-verify-jwt` con sesión de CLI autorizada (requiere acceso a npm).

En Edge Functions > Secrets añade:
- `TAJIRI_IG_CRON_SECRET`: el mismo secreto aleatorio de Vault.
- `TAJIRI_SUPABASE_SECRET_KEY`: clave privada `sb_secret_...` del mismo proyecto, como la que ya usa el backend (idealmente una clave dedicada a esta función). No usar publishable ni NEXT_PUBLIC.
- `INSTAGRAM_USER_ID`: el ID que ya funciona en `.env.local`.
- `INSTAGRAM_API_VERSION`: la versión que ya funciona en `.env.local` (v27.0 si no estaba definida).

`SUPABASE_URL` se proporciona automáticamente en el runtime. El token de Instagram no va en los secretos de Edge Functions porque debe poder actualizarse automáticamente en Vault. No registrar URLs de renovación ni cuerpos de las consultas; el endpoint de Meta utiliza un token en query string por especificación, así que evitar logs de URLs y trazas con credenciales.

## 4. Programar y probar
Ejecuta `supabase/instagram-cron.sql` en SQL Editor (puede requerir habilitar Cron/pg_net desde Dashboard). El job se llama `tajiri-instagram-sync`, minuto 15 de cada hora. Ejecuta a continuación `supabase/instagram-run-once.sql` para pedir una primera sincronización sin esperar al siguiente cron. Recibirás un ID de petición; no significa que haya finalizado. Comprueba el registro de la función y ejecuta aparte esta consulta que no devuelve credenciales:

```sql
select status,last_attempt,last_sync,last_renewal,expires_at,error_code,jsonb_array_length(posts) as count
from public.tajiri_instagram_state;
```

Debe mostrar `ready`, fecha `last_sync` reciente y publicaciones > 0 si hay contenido en la cuenta. `last_renewal` y `expires_at` pueden estar vacíos antes de la primera renovación. `error` o `reauthorize` requieren revisión; `missing_token` indica que no se encuentra el secreto en Vault. Comprueba también que una petición sin el encabezado secreto recibe 403. El job de Cron que encola HTTP puede figurar como correcto aunque el worker falle; el estado y los logs de Edge Function son los que confirman el resultado.

## 5. Cambiar el Blog al modo automático
Solo cuando el paso 4 sea correcto, añade `INSTAGRAM_SYNC_ENABLED=true` en `.env.local` y en el proveedor donde se alojará Next.js. Conserva `SUPABASE_SECRET_KEY` y `NEXT_PUBLIC_SUPABASE_URL`. Ejecuta `npm run build && npm run start`. Prueba `/blog` y `/admin` con tu cuenta autorizada. Una vez verificada la sincronización, elimina el token fijo `INSTAGRAM_ACCESS_TOKEN` del entorno de Next.js (no de Vault). Hasta entonces mantenlo para poder regresar al modo directo si fuera necesario.

## Operación y límites
- En `/admin`, el estado de Instagram incluye última consulta, último intento, última renovación, expiración conocida, cantidad y errores sin secretos. No envía correo ni notificaciones externas. Si deja de ejecutarse durante tres horas, aparece una advertencia al consultar el panel.
- Si la API falla, se conserva la última instantánea de hasta 24 publicaciones, con textos, URLs y enlaces. NO se copian los archivos multimedia: las URLs de Instagram pueden caducar y entonces la tarjeta presenta un enlace a Instagram. El respaldo no cubre una caída de Supabase y debe respetar las condiciones de Meta y las eliminaciones de contenido; una sincronización exitosa sustituye la instantánea.
- Ante revocación: reautoriza en Meta, actualiza el secreto existente `tajiri_instagram_token` de Vault (no crees otro con el mismo nombre), y ejecuta nuevamente `instagram-run-once.sql`. La expiración vuelve a desconocida hasta confirmar la primera renovación. No se inventa una fecha.
- Si necesitas detenerlo: `select cron.unschedule('tajiri-instagram-sync');` y desactiva el modo automático en Next.js. Para volver a modo directo, usa un token vigente en el entorno y reinicia. No desinstales extensiones compartidas.
- La función está protegida por un secreto de invocación y un lease de cinco minutos. La renovación persiste la respuesta antes de consultar medios. Aun así, si la API devuelve un token nuevo y la base de datos falla justo al guardarlo, puede ser necesario intervenir manualmente. El sistema no garantiza renovación perpetua.

## Verificaciones realizadas
40 pruebas Node exitosas con servicios simulados (incluye seis nuevas), comprobación TypeScript aislada del worker. SQL/Edge Functions no ejecutados en el proyecto de Tajiri; no se pudo probar la instalación ni el build completo de Next.js en este entorno. El proyecto no incluye credenciales reales. Mantén tu `.env.local` existente. No se modificó el diseño público, salvo el aviso de respaldo y el enlace si una imagen falla, ni los permisos de galería o Analytics.

Referencias: https://supabase.com/docs/guides/database/vault ; https://supabase.com/docs/guides/functions/schedule-functions ; https://supabase.com/docs/guides/functions/auth-headers ; https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login/
