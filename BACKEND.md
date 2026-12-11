# TAJIRI 2.0 · Checkpoint 41 — Backend y preparación de publicación

## Instalación (sin cambios visuales)
- Trabaja sobre una copia del proyecto. Conserva `.env.local` del Checkpoint 40, no reemplaces las variables existentes.
- En Supabase, Settings > API Keys, crea/selecciona una clave secreta `sb_secret_…`. Añádela a `.env.local` como `SUPABASE_SECRET_KEY`. Esta clave tiene acceso elevado: solo servidor, nunca `NEXT_PUBLIC_`, nunca en el repositorio ni en chat.
- En SQL Editor ejecuta `supabase/analytics-setup.sql` de este checkpoint. Se puede volver a ejecutar; conserva estadísticas y cuentas. No modifica `public.gallery` ni sus políticas. El contador del checkpoint 40 deja de poder escribir después de la migración: coordina la actualización del código y el SQL.
- Crea el usuario de Auth y autorízalo en `tajiri_admins` según ANALYTICS.md si todavía no lo has creado. Ejecuta `supabase/audit-readonly.sql` para verificar los permisos.
- Ejecuta `npm ci`, `npm run test:backend` (Node 22.13+), `npm run build` y `npm run start`. Si solo quieres probar en desarrollo, `npm run dev`.
- Visita Inicio, Blog, Galería y una campaña, entra en /admin con tu cuenta y actualiza. Revisa en DevTools que POST /api/analytics responde 204; 503 indica configuración/servicio no disponible, 429 límite temporal.
- En producción configura las mismas variables en el proveedor de hosting. Puedes desactivar el registro con `TAJIRI_ANALYTICS_ENABLED=false` (el endpoint responderá 204 sin guardar). Usar una base separada para pruebas evita mezclar estadísticas.

## Cambios técnicos
- Escritura de estadísticas mediante clave secreta del servidor. RPC no ejecutable por anon ni authenticated, sin modificar los permisos de lectura de administradores.
- Validación de origen, contenido JSON, 512 bytes máximos, campos y rutas permitidas; límite de 180 registros/minuto por instancia. No guarda IP ni identificadores. No es protección distribuida contra bots; la cifra sigue siendo aproximada.
- Inicio de sesión: las contraseñas no viajan como query string aunque JS no cargue; reautenticación al caducar el token. No se añadió almacenamiento persistente de tokens.
- Integraciones: galería de solo lectura en páginas de 12 fotos, ordenadas por fecha e ID. Se consulta una fila adicional para detectar la página siguiente, con un máximo de 15 s por petición. Instagram valida la respuesta y no sigue redirecciones con la credencial. Ningún cambio en tablas existentes ni en las URL/configuración confirmadas.
- Cabeceras HTTP contra embedding externo, MIME sniffing, permisos innecesarios; noindex para admin y API. No es una auditoría completa de seguridad y no se implantó CSP por posibles incompatibilidades con las campañas existentes.
- Sitemap de las seis páginas y nueve campañas, robots.txt, metadatos de campañas. Se mantiene www.productostajiri.com como dominio canónico, confirmar en despliegue. /admin no figura en el sitemap; no se bloquea en robots.txt para que los buscadores puedan leer noindex. La autorización es independiente de la indexación.

## Pruebas y límites
`npm run test:backend` ejecuta nueve pruebas usando respuestas simuladas, no toca ninguna cuenta real. El proyecto no tiene dependencias de Next instaladas en este entorno: no se ha hecho build, pruebas de navegador ni ejecución SQL real. La prueba de SQL verifica texto y cobertura, no sustituye un test de permisos en PostgreSQL.

## Pendientes antes de publicar
- Confirmar build y probar en una copia de Supabase/producción; revisar permisos antiguos de galería y deshabilitar registro público en Auth si no se utiliza. No eliminar datos ni políticas sin respaldo.
- Renovar el token de Instagram compartido anteriormente; no compartir el nuevo. Definir procedimiento de renovación y revocación.
- Validar dominio y HTTPS; revisar sitemap, robots, metadatos y Search Console.
- Revisar consentimiento, tratamiento de datos y aviso de privacidad con el titular de Tajiri. La medición propia usa sessionStorage; GA4, Meta Pixel y Clarity requieren sus identificadores, revisión de consentimiento y prueba real. No se añadieron rastreadores de terceros ni se declaró cumplimiento jurídico.
- Medir Lighthouse y revisar rendimiento real. Preparar backup, monitoreo de errores, límites distribuidos/antibots y capacitación. Ninguna publicación o cambio en las cuentas externas se realizó desde este entorno.
