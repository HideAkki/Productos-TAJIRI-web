# Checkpoint 53 — Microsoft Clarity

Proyecto: `zowcfelo2a`. Instalación directa, sin GTM ni integración adicional de GA4. No requiere nuevas variables de entorno ni SQL. Conservar `.env.local` fuera del ZIP.

## Configuración recomendada en Clarity

- Settings / Configuración > Masking / Enmascaramiento: seleccionar Strict (Estricto). No habilitar desenmascaramiento de campos privados. Revisar una grabación real antes de publicar. El administrador se protege adicionalmente con `data-clarity-mask` y no monta su interfaz privada si el documento ha solicitado Clarity; fuerza una navegación completa en ese caso.
- En la configuración de consentimiento del proyecto, exigir autorización explícita para las cookies y mantener almacenamiento publicitario denegado. El código usa Consent V2 con `ad_Storage: 'denied'` y `analytics_Storage: 'granted'` solamente tras autorización de analítica. Denegar cookies no equivale a impedir la recopilación sin cookies: por eso la carga del SDK se bloquea antes de la autorización y se recarga el documento al revocarla. No se garantiza retirar información previamente transmitida.
- No habilitar otra instalación de Clarity mediante GTM, GA4 u otros complementos.
- No introducir datos personales en URLs, parámetros UTM ni etiquetas. Revisar retención, tratamiento internacional y política de privacidad con el responsable de Tajiri.

Referencias oficiales:
- https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2
- https://learn.microsoft.com/en-us/clarity/setup-and-installation/consent-management
- https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking
- https://learn.microsoft.com/en-us/clarity/faq

## Implementación

El script propio `public/clarity.js` se añade a las diez campañas y al Tracker de Next.js en rutas públicas; la lista de rutas permitidas impide solicitar el SDK en /admin y rutas desconocidas. Se comprueba el consentimiento de analítica v4, incluidos cambios de página, páginas restauradas y cambios de visibilidad. No se llama a la API de identificación de usuarios. Al revocar, se solicita denegación y parada, se eliminan cookies _clck y _clsk accesibles y se recarga el documento para retirar el SDK. La llamada de parada es complementaria; la recarga es la barrera de retirada del script. Los datos de grabación y mapas dependen de la configuración real del servicio. No se altera el diseño de las campañas.

Se actualiza el consentimiento de v3 a v4 en el navegador, el endpoint de analítica propio, Meta y GA4; se pide una nueva elección por el cambio de proveedores. Documentos de checkpoints anteriores describen la versión histórica. La política es un borrador pendiente de aprobación.

## Validación real pendiente

1. `npm ci`, `npm run dev`. Abrir ventana privada; en Network filtrar `clarity.ms` (no confundir el archivo propio `/clarity.js`). No debe solicitarse Clarity con cookies necesarias o solo publicidad. Evitar contaminar la propiedad de producción con pruebas locales, o usar un proyecto de pruebas.
2. Aceptar analítica y verificar la solicitud a `https://www.clarity.ms/tag/zowcfelo2a`. Recorrer productos y campaña Chakula. Revisar una sesión en el dashboard de Clarity y confirmar que los textos sensibles estén enmascarados.
3. Retirar el consentimiento desde Cookies. Comprobar la recarga, ausencia de solicitudes nuevas al SDK y eliminación de las cookies accesibles. Verificar también que /admin no solicita Clarity, incluso tras navegar por la web pública. No introducir credenciales reales en pruebas de grabaciones hasta confirmar esta exclusión.
4. Ejecutar `npm run build`. En producción verificar que Meta Pixel y GA4 sigan sin duplicados y que los cambios de consentimiento se respeten.

Pruebas automatizadas locales: `npm run test:backend` (21 casos, servicios simulados). No se han realizado solicitudes reales a Clarity ni compilación Next.js: dependencias no instaladas en el entorno.
