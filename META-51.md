# Checkpoint 51 — Meta Pixel

Pixel: `1151851147387994` (identificador público, no requiere clave adicional).

## Cambios
- `public/meta-pixel.js`: carga el SDK oficial de Meta únicamente después de autorización explícita de publicidad, en las seis páginas públicas, privacidad y diez campañas. Excluye `/admin`, API y rutas desconocidas. Desactiva configuración automática antes de inicializar; no implementa coincidencias avanzadas ni envía correos, teléfonos ni compras ficticias. Revisar los ajustes automáticos de la fuente de datos en Meta.
- Eventos: `PageView` en rutas autorizadas, `ViewContent` al entrar a la campaña combinada y `ChakulaConocerMas` (evento personalizado) al pulsar su CTA final. El envío del clic no retrasa el enlace; puede perderse si el SDK aún no terminó de cargar o el navegador bloquea el envío. No constituye compra ni lead.
- Se omite el `<noscript>` original porque dispararía una solicitud sin comprobar el consentimiento. Cookie nueva `tajiri_consent_v2` (180 días): `essential`, `analytics`, `marketing`, `all`. Se pide una nueva elección a quienes tenían v1. Analítica propia solo con `analytics`/`all`, publicidad solo con `marketing`/`all`. Al retirar publicidad desde el panel se llama a `revoke`, se intenta eliminar `_fbp`/`_fbc` de primera parte y se recarga la página si se había solicitado el SDK. No borra información ya recibida por Meta.
- Se actualiza la política de privacidad (borrador para revisión de Tajiri). No se modifica el SQL ni las credenciales. No se añade GA4, Clarity ni Conversions API.

## Verificación en el equipo del desarrollador
1. Conserva `.env.local`, instala dependencias si corresponde, `npm run test:backend`, `npm run dev` y posteriormente `npm run build`.
2. En el Administrador de eventos de Meta, selecciona el origen de datos correspondiente al Pixel y abre Probar eventos. Abre la URL de prueba (local o desplegada si Meta no admite la local), sin bloqueadores. Las pruebas con el Pixel real pueden enviar datos a Meta; usa un perfil de navegador de pruebas.
3. En sesión privada abre `/campanas/chakula/index.html?utm_source=meta&utm_medium=paid_social&utm_campaign=chakula`. Antes de consentir y al elegir Solo necesarias, comprueba en Network que no se solicitan `fbevents.js` ni `facebook.com/tr`. La opción solo analítica no debe activar Meta.
4. Abre Cookies, Personalizar, habilita solo Publicidad y guarda. Comprueba `PageView` y `ViewContent`, y que no se llama a `/api/analytics`. Pulsa Conocer más para comprobar `ChakulaConocerMas` y la llegada a la portada. Con ambas finalidades habilitadas, también funciona el contador propio (si está configurado).
5. Retira la autorización y comprueba que tras recarga no se vuelve a solicitar el SDK. Verifica que `/admin` no dispara PageView. Comprueba los eventos también con Meta Pixel Helper y revisa duplicados, cookies y ajustes automáticos de Meta. No se garantiza entrega de todos los eventos (bloqueadores y fallos de red).
6. El evento personalizado puede servir para crear una conversión personalizada en Meta tras verificar su recepción; no es una compra ni una venta. La URL de publicidad no cambia. La política requiere aprobación del titular y revisión de proveedores/transferencias antes del lanzamiento.

## Pruebas efectuadas
15 pruebas Node exitosas con servicios simulados, incluidas las de Meta, consentimiento y analítica propia. El navegador del entorno bloqueó la navegación de prueba; no se verificó recepción real de Meta ni compilación Next.js. No se enviaron eventos reales durante estas pruebas.

Referencia: https://developers.facebook.com/docs/meta-pixel/implementation/gdpr/ y https://github.com/meta/GoogleTagManager-WebTemplate-For-FacebookPixel/blob/main/template.tpl
