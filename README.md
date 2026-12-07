# Tajiri 2.0 — copia de trabajo

Proyecto original del usuario con la propuesta editorial 02 de Home integrada como borrador.

## Ejecutar

```bash
npm ci
npm run dev
```

Abrir http://localhost:3000.

## Alcance
Home responsive, navegación interna, contacto por teléfono, correo y WhatsApp (datos visibles en la web anterior, verificar que sigan vigentes), imágenes WebP locales. No se incluyen todavía CMS, analítica, catálogo completo, SEO de producción ni rutas de producto. Los CTA de producto llevan al contacto provisionalmente. La imagen del café no se pudo copiar del sitio público; la tarjeta contiene una composición tipográfica de reserva. Sustituir por fotografía oficial al recibirla. Las fotografías originales de envases pueden mostrar información anterior; validar antes de publicar. Las escenas de consumo son ilustrativas. No se han inferido ingredientes, instrucciones de café ni estados nuevos de comercialización.

Los estados LEACTIVA y TURARI corresponden al sitio público consultado. Revisarlos con el cliente. La ruta final de Chakula será `/chakula-cacao` cuando se integre la nueva landing aprobada. No se modificó la web publicada.

## Propuesta 02
Nueva portada de campaña con Nala, protagonismo tipográfico, rojo corporativo, franja amarilla y composición asimétrica de Chakula. Se conserva el primer prototipo sin modificar.

## Verificación

Se verificaron la sintaxis TSX y las referencias a archivos locales. Compilación Next.js y pruebas en el proyecto real pendientes: el ZIP original excluye node_modules.

## Checkpoint 02 — Home 03
- Portada de campaña con imagen original de Nala, composición diagonal y marquesina animada.
- Presentaciones originales integradas sin reescritura en `public/campanas/chakula-cacao/` y `public/campanas/imara-asili/`, enlazadas desde la Home. La segunda presentación es de suero, no de yogurt.
- Las dos experiencias son archivos HTML estáticos dentro del proyecto; en una siguiente fase podrán migrarse a componentes React si se necesita.
- No se conectaron bases de datos, CMS ni servicios externos. El presupuesto y los 22 requisitos siguen pendientes de validación global. Se mantiene la foto oficial de café como pendiente.
- TSX transpilado para la vista HTML de revisión; `npm ci --offline` falló por falta de dependencias en caché. No se certifica `next build`.

## Checkpoint 03 — Home 03.1
- Eliminado el texto decorativo «¡HOLA!» detrás de Nala. La imagen original y las demás secciones se conservan.

## Checkpoint 04 — Terminología Chakula
- Usar siempre «malteada» en los detalles de Chakula. Se actualizaron los textos, navegación, descripción accesible y nombre del recurso gráfico de la campaña.

### Checkpoint 05 — Chakula Premium Café
- Campaña navegable en `/campanas/chakula-cafe/index.html`, enlazada desde Home.
- Imagen facilitada por el cliente; simulación de preparación 1:2 (proporción habitual en protocolo de café).
- Textos públicos: malteada. La fotografía suministrada conserva su etiqueta original; revisar arte de etiqueta antes de publicar.
- Sin integraciones externas.

### Checkpoint 06 — Café: consumo cotidiano
- Nueva fotografía ilustrativa de botella y taza de malteada, sin toppings ni dulces; detalle derivado de la misma foto. WebP locales.
- Conserva las cinco escenas, navegación y simulador 1:2. Revisar la errata del texto impreso en el envase antes de publicación.

### Checkpoint 07 — Cacao: preparación interactiva
- La escena 04 de Cacao adopta la preparación 1:2 y simulador de Café, con su propia paleta violeta/cacao. Conserva las seis escenas y navegación. Proporción confirmada por el cliente para ambas variantes.

### Checkpoint 08 — Home: familia Chakula
- Café y Cacao comparten jerarquía, botella, proporción 1:2 y enlace a su campaña. Se conserva el color rosa de Café y la campaña V02 aprobada, sin cambios en las demás secciones.

### Checkpoint 09 — Yogurt griego Imara Asili Premium
- Campaña de cinco escenas en `/campanas/yogurt-griego/index.html`, con navegación por desplazamiento, teclado y botones, y selector de 255 g / 454 g. Enlace desde catálogo Home.
- Se reutilizan las imágenes existentes de los envases y el desayuno; los acercamientos son recortes. Acompañamientos ilustrativos; sin afirmaciones nutricionales no verificadas.
- Sin servicios externos ni cambios en otras campañas.

### Checkpoint 10 — Yogurt griego V02
- Reutiliza la composición de seis escenas, animaciones, navegación y selector de tamaños de la campaña de suero aprobada; adapta textos, imágenes y envases de yogurt.
- Conserva el acceso desde la Home y las demás campañas sin cambios.

### Checkpoint 11 — Yogurt griego bebible
- Campaña de seis escenas basada en el suero, en `/campanas/yogurt-griego-bebible/index.html`. Alterna botella y bebida servida; formato confirmado 250 ml.
- Foto original del envase y escenas ilustrativas generadas, separadas y optimizadas a WebP. Sin afirmaciones sobre origen de la leche o nutrición hasta verificar ficha oficial.
- Acceso desde la Home; sin cambios en campañas aprobadas ni integraciones externas.

### Checkpoint 12 — Yogurt griego bebible V02
- Escena 04 / El producto: se elimina el selector de botella/vaso; queda el envase de 250 ml y su formato para llevar.
- Textos adaptados a la ficha compartida por el cliente: leche de búfala, textura suave y fluida, elaboración artesanal y consumo cotidiano.
- Pendiente contrastar el origen de la leche con el texto del sello del envase original antes de publicación.
- Otras campañas y servicios externos sin cambios.

### Checkpoint 14 — Integración de campañas y marca adaptativa
- Las cinco campañas permanecen enlazadas desde la Home.
- Suero costeño, yogurt griego y bebible usan el wordmark tipográfico de Chakula, heredando el color del encabezado por escena; se elimina la restricción de tamaño del antiguo icono móvil.
- Vista HTML autónoma regenerada a partir de las cinco campañas del proyecto. Sin nuevas conexiones externas.

### Checkpoint 15 — Su-Kukayo de arroz
Campaña en `/campanas/su-kukayo/index.html`, seis escenas y demostración ilustrativa de topping. Datos tomados del envase de 200 g; ficha comercial pendiente de validar.

### Checkpoint 16 — Su-Kukayo V02
Se incorporan las dos fotografías ilustrativas aprobadas, optimizadas en WebP, y se adapta la comunicación a la ficha comercial compartida. El recorte del envase original permanece en portada y escena de producto. Se conserva la demostración interactiva. Las fotos generadas pueden presentar diferencias menores de etiqueta; usar el arte original para cualquier verificación del empaque.

### Checkpoint 17 — Su-Kukayo V03
Se elimina la escena 04 de demostración de topping. La campaña conserva cinco escenas, fotografías y envase original, con navegación y numeración actualizadas. Sin cambios en las demás campañas ni servicios externos.

### Checkpoint 18 — Masa para arepas con linaza
- Campaña de cinco escenas, con tres fotografías aprobadas y recorte del producto original. Sin etiqueta ni peso comercial inventados. Textos de la ficha aportada por el cliente. Enlazada desde el catálogo de la Home.

### Checkpoint 19 — SARA Dulce
- Campaña de cinco escenas, basada en la ficha compartida y las tres fotografías aprobadas. Envase original sin etiqueta ni peso inventado. Ruta: `/campanas/sara-dulce/index.html`. Tarjeta en Home.

## Checkpoint 20 — LEACTIVA
Nueva campaña de cinco escenas con selector de cuatro sabores, colores temáticos (no equivalencias confirmadas de color de bebida), fotografías ilustrativas aprobadas y ficha original. Integrada en catálogo e innovación.

## Checkpoint 22 — LEACTIVA V02
Nombre en una sola línea y selector con cuatro botellas flotantes WebP con transparencia. Correspondencia visual provisional según el orden de la referencia: hierbabuena verde, manzanilla morado, limonaria amarillo, orégano rojo. Validar con cliente. Recortes generados, etiquetas ilustrativas.

## Checkpoint 23 — Home 04.9
- Sin filtros nuevos: se conserva el catálogo actual.
- Tarjetas con enlaces extendidos, animaciones por familia, partículas decorativas y reducción de movimiento.
- LEACTIVA editorial en innovación; TURARI permanece en desarrollo.
- Animación de entrada y restauración de scroll mediante sessionStorage en navegación de la misma pestaña.
- Las nueve campañas se mantienen byte a byte; sin cambios a las integraciones.

## Checkpoint 24 — Nuestros productos
Nueva ruta `/productos` con nueve referencias y navegación a campañas. Sin filtros; la Home conserva su composición. El botón de regreso en campaña apunta al catálogo cuando se entra con `?desde=productos`. La vista local incluye `productos.html`.

## Checkpoint 25 — Nuestra historia
Ruta `/nuestra-historia`, navegación desde Home y catálogo. Cronología y biografía adaptadas de https://www.productostajiri.com/conocenos/nuestra-historia. Fotos originales por URL remota: no se pudieron descargar en el entorno; se muestran fichas tipográficas si no cargan. Para publicar sin dependencia externa, incorporar las fotos originales localmente. Sin cambios en campañas, filtros ni catálogo.

## Checkpoint 26 — Nuestra Historia
Se reemplaza únicamente la apertura por el relato completo entregado por el cliente, con su título, tres párrafos y bienvenida. Se conservan los capítulos y el resto de las páginas.

## Checkpoint 28 — Cronología única
Tres capítulos desplegables con los textos completos proporcionados por el cliente. Sin duplicar la línea de tiempo. Fotos originales remotas pendientes de incorporación local.

## Checkpoint 29 — Fotografías históricas originales
Se incorporaron los cuatro archivos WebP entregados por el cliente, en `public/images/history/`, sin retoque ni recorte. La cronología y sus relatos siguen intactos. Las imágenes ya no dependen del sitio anterior.

## Checkpoint 30 — Galería
Ruta `/galeria`: Masonry, visor nativo con título y descripción completos, navegación por teclado/flechas/gestos y carga visual en grupos de 12. `src/components/gallery/gallery-data.ts` normaliza la fuente; actualmente devuelve datos de demostración, no consulta Supabase. Al integrar, mapear los campos reales y URLs de Cloudinary, aplicar paginación en la consulta y retirar la bandera demo. No incluir claves privadas en el cliente. Las imágenes generadas se identifican como ilustrativas en el visor. No se alteró el catálogo ni Nuestra Historia.

## Checkpoint 31 — Galería conectada
Consulta REST de solo lectura a `public.gallery` (`id`, `title`, `description`, `date`, `image_url`). Configuración pública incluida en `.env.local`; no usa service_role. Las imágenes se ordenan por fecha descendente y por id, con paginación de consulta y carga visual de 12 en 12. Fechas y descripciones aparecen solo en el visor; los campos vacíos se omiten. No se reemplazan errores de conexión por datos de prueba. La consulta real no pudo probarse en el entorno (DNS externo bloqueado). Revisar que la política RLS permita SELECT a anon y que los registros sean públicos antes de publicar. No se modificó Supabase ni Cloudinary.

## Checkpoint 32 — Cache Components
Se eliminó force-dynamic de la ruta /galeria y se aisló la consulta no cacheada dentro de Suspense con una vista de carga. Sin cambios en Supabase, Cloudinary o la configuración global. Compilación no verificada en este entorno sin dependencias instaladas.

## Checkpoint 33 — Portafolio
Ruta `/portafolio` y lector digital de siete láminas originales aportadas por el cliente. Archivos WebP locales, navegación por índice, flechas y ampliación. Se conserva la galería del checkpoint 32. Las láminas son las versiones entregadas, sin rediseño ni productos añadidos.


## Checkpoint 34 — Redes sociales en el footer
Bloque compartido en todas las páginas principales. Instagram, Facebook, TikTok y Kwai recuperados del Linktree de la marca; LinkedIn del fundador (URL de perfil inferida del identificador público, pendiente de verificación directa). Se conserva WhatsApp y el resto de la estructura. Sin cambios en Supabase ni las campañas.

## Checkpoint 35 — Footer
Footer compartido reorganizado en identidad, navegación, contacto y redes; conserva enlaces sociales y WhatsApp. Se retira el enlace provisional «Sitio actual». Sin cambios a las campañas ni Supabase.

## Checkpoint 36
Footer compartido: cinco iconos SVG monocromáticos con enlaces originales, etiquetas accesibles y nombres al pasar el cursor. Sin cambios en la conexión de galería.

## Checkpoint 37 — Blog
Ruta `/blog`, integrada al encabezado y footer. La vista previa contiene seis ejemplos identificados explícitamente como simulación, no publicaciones reales. La ruta Next.js no muestra publicaciones inventadas: consulta Instagram Login API si existe `INSTAGRAM_ACCESS_TOKEN` en `.env.local` (secreto únicamente del servidor), opcionalmente `INSTAGRAM_USER_ID` y `INSTAGRAM_API_VERSION`. Cuenta profesional y permiso `instagram_business_basic` requeridos; revisar la integración existente antes de activar y confirmar la versión de API y renovación del token. Si no hay credenciales o falla la consulta, ofrece acceso al perfil oficial. Sin cambios a Supabase. Consulta de hasta 24 publicaciones, pendiente de prueba real. No se requieren dependencias nuevas; compilación no verificada en este entorno.

## Analítica (Checkpoint 40)

`/admin` ahora es un panel de solo lectura. Consulta [ANALYTICS.md](ANALYTICS.md) para activar estadísticas en Supabase. Conserva tu `.env.local` local.

## Checkpoint 41
Consulta `BACKEND.md` para activar el contador endurecido, verificar permisos y preparar el despliegue.

## Checkpoint 43
Composición editorial de Home. Véase DESIGN-43.md.

## Checkpoint 44
Experiencia móvil editorial. Véase DESIGN-44.md.

## Checkpoint 45
Transiciones editoriales nativas entre páginas públicas. Ver [DESIGN-45.md](DESIGN-45.md).

### Checkpoint 46 — Página 404
`src/app/not-found.tsx` utiliza la convención nativa de App Router para rutas no encontradas. Reutiliza Nala, el encabezado y pie aprobados; su CSS está aislado. Probar con `/una-ruta-que-no-existe` en el servidor local. La demostración HTML incluye `404.html` como vista de prueba.

### Checkpoint 47 — Ilustración de Nala en 404
Se utiliza la imagen WebP aprobada por el cliente, exclusiva de la página 404; se conserva la ilustración de la Home. Tamaño ajustado para mantener las proporciones.

## Checkpoint 48
Campaña Chakula combinada para Meta. Ver [CAMPAIGN-48.md](CAMPAIGN-48.md).

## Checkpoint 50
Consulta [PRIVACY-50.md](PRIVACY-50.md) para la configuración y las comprobaciones de consentimiento.

## Checkpoint 51 — Meta Pixel
Consulta [META-51.md](META-51.md). Esta versión sustituye la cookie v1 de Checkpoint 50 por v2 con permisos separados de analítica y publicidad.

## Checkpoint 52 — GA4
Integración directa con consentimiento v3 y medición manual. Ver [GA4-52.md](GA4-52.md) para configuración del flujo y pruebas.


### Checkpoint 53 — Microsoft Clarity

Integración directa con consentimiento v4, exclusión de /admin y grabaciones autorizadas. Consultar [CLARITY-53.md](CLARITY-53.md). Los archivos GA4-52.md y anteriores documentan sus checkpoints históricos.

### Checkpoint 54 — UTM y conversiones

Atribución por finalidad consentida en la sesión, seguimiento de selección de productos y clics en WhatsApp, y conservación del CTA de Chakula. Ver `UTM-54.md` para URL de Meta, eventos, configuración de informes y pruebas. No requiere migración ni variables nuevas. El dashboard propio no cambia.

## Checkpoint 55
Optimización de recursos adaptativos y caché. Ver [PERFORMANCE-55.md](PERFORMANCE-55.md) para mediciones de archivos, pruebas y validación de producción pendiente.

## Checkpoint 56 — Seguridad
Revisar [SECURITY-56.md](SECURITY-56.md). Incluye auditoría SQL de solo lectura y endurecimiento opcional de gallery; no ejecutar cambios sin verificar otras aplicaciones. Se mantienen los recursos públicos y las dependencias.

## Checkpoint 57 — candidato a lanzamiento
Consultar [RELEASE-57.md](RELEASE-57.md). `npm run check:release` comprueba las rutas y cabeceras HTTP de un servidor ya arrancado; no sustituye las pruebas de navegador, servicios reales ni Lighthouse.

## Checkpoint 59
Renovación automática y respaldo opcional de Instagram. Sigue [INSTAGRAM-59.md](INSTAGRAM-59.md) antes de activar `INSTAGRAM_SYNC_ENABLED=true`.
