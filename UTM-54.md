# Checkpoint 54 — Atribución UTM y eventos de interés

Sin cambios visuales ni SQL. Conservar `.env.local`. Los eventos de conversión se consultan en Meta y GA4; el dashboard privado de Supabase sigue registrando conteos agregados, no conversiones individuales. Clarity sigue funcionando como en el checkpoint 53.

## URL de destino para anuncios (después del despliegue)

https://www.productostajiri.com/campanas/chakula/index.html?utm_source=meta&utm_medium=paid_social&utm_campaign=chakula

Para diferenciar anuncios se puede añadir `&utm_content=video_01`, `&utm_content=imagen_02`, etc. Mantener los valores consistentes y no incluir datos personales. Para diferenciar plataformas manualmente, utilizar `utm_source=facebook` o `utm_source=instagram` cuando se trate de anuncios separados. No alterar el medio si se desea comparar campañas de forma coherente. No cambiar una URL de anuncio activo hasta comprobar el despliegue.

## Eventos

| Acción | GA4 | Meta |
|---|---|---|
| Visita pública autorizada | page_view | PageView |
| Entrada en una de las diez campañas | view_item | ViewContent |
| CTA final Chakula | chakula_conocer_mas | ChakulaConocerMas |
| Selección de un producto por enlace | select_item | ProductClick |
| Clic en el WhatsApp oficial | whatsapp_click | WhatsAppClick |

No se emiten Purchase ni generate_lead: un clic no demuestra una conversación o una venta. No se añaden ingresos ficticios. El clic se registra antes de la navegación sin bloquearla; si el SDK todavía no ha cargado, el evento puede perderse. Bloqueadores, rechazo de consentimiento y restricciones de los navegadores también reducen la cobertura.

## Atribución y consentimiento

`public/attribution.js` acepta solo `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `utm_id`, con valores de hasta 100 caracteres (letras, números, espacio, punto, guion y guion bajo), sin duplicados. No copia fbclid ni parámetros arbitrarios. El SDK de Meta conserva su comportamiento propio según el permiso publicitario. Utilizar nombres o IDs de campañas sin información personal. Los valores de UTM no son prueba de atribución ni se consideran confiables para decisiones de seguridad.

Se guarda la última llegada etiquetada por finalidad consentida, de forma separada en sessionStorage, sin identificadores nuevos. La atribución vence a los 30 minutos desde la última lectura de una URL etiquetada. Se reemplaza con una llegada etiquetada nueva y se elimina cuando se retira el permiso de esa finalidad. En la campaña combinada los enlaces al inicio conservan los UTM únicamente con autorización. Los parámetros no se añaden a URLs externas ni a enlaces hacia productos. Las rutas privadas no generan eventos. La política y la descripción del consentimiento se actualizan sin modificar su versión v4, porque las finalidades y proveedores no cambian (la atribución de campañas ya estaba descrita); revisar la política antes de publicar.

Los eventos GA4 y Meta añaden parámetros `tj_source`, `tj_medium`, `tj_campaign`, `tj_content`, `tj_term`, `tj_id` si están disponibles para su finalidad. GA4 conserva UTM de la URL actual en page_location y su atribución estándar sigue siendo independiente. Los parámetros personalizados no sustituyen los informes de adquisición nativos ni las ventanas de atribución de Meta.

## Configuración en las cuentas

1. GA4: después de recibir los eventos, en Administrador > Eventos, marcar `whatsapp_click` como evento clave si se desea medir intención de contacto. `chakula_conocer_mas` puede marcarse como microconversión independiente, no como venta. Para consultar los parámetros tj_* en informes propios, crear dimensiones personalizadas de ámbito evento (por ejemplo, nombre «Campaña Tajiri», parámetro `tj_campaign`). Usar informes de adquisición para UTM estándar. La creación de dimensiones no es retroactiva.
2. Meta: en Administrador de eventos, seleccionar Pixel 1151851147387994 y verificar `ChakulaConocerMas`, `WhatsAppClick`, `ProductClick`. Crear conversiones personalizadas basadas en los eventos si aparecen disponibles y son adecuados para el objetivo de campaña. No cambiar la optimización de anuncios en curso sin revisar volumen y objetivo con el cliente.
3. No es necesario GTM ni Conversions API para este checkpoint.

## Pruebas en navegador después de desplegar

Abrir la URL etiquetada con un perfil limpio. Primero rechazar y comprobar que no hay solicitudes de GA4/Meta ni valores tajiri:attribution:* en sessionStorage. Aceptar solo analítica y comprobar GA4; repetir con solo publicidad para Meta; comprobar las dos finalidades juntas y retirar cada una. En cada caso navegar de Chakula a Inicio, a un producto y al enlace de WhatsApp. Revisar GA4 Tiempo real o DebugView y Meta Probar eventos. Verificar que el CTA mantiene UTM con permiso y que al retirar el permiso desaparecen. No se necesita enviar un mensaje de WhatsApp para probar el clic. Evitar contaminar los datos de producción con pruebas repetidas; usar un entorno de prueba cuando sea posible.

`npm run test:backend`: 27 pruebas simuladas. `npm run build` pendiente: las dependencias no están instaladas en el entorno de preparación. No se han modificado las cuentas externas ni validado entregas reales de eventos.

Referencias: https://developers.google.com/analytics/devguides/collection/ga4/events ; https://developers.google.com/analytics/devguides/collection/ga4/event-parameters ; https://developers.facebook.com/docs/marketing-api/reference/custom-conversion/ .
