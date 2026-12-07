# Chakula Premium — landing de campaña

Landing estática, sin dependencias ni fuentes externas. Para probar: abrir index.html o ejecutar `python3 -m http.server 8000` desde esta carpeta.

## Integración
- Publica esta carpeta en una ruta independiente (por ejemplo `/experiencia/chakula-cacao/`). Si Tajiri usa Next.js, una opción es copiarla a `public/experiencia/chakula-cacao/` y usar `/experiencia/chakula-cacao/index.html` como URL de campaña, o configurar una reescritura para la URL limpia. Adapta al framework real.
- No añadas enlaces en el menú ni en el sitemap. Incluye el meta robots noindex (ya incorporado); no es autenticación ni una página privada.
- Los tres enlaces de Tajiri usan `/` como destino provisional. Sustituye el CTA por la URL real del producto/compra cuando se confirme.
- Para anuncios, prueba la URL pública y la conversión antes de publicar. No hay rastreo ni integraciones de analítica o pagos.
- Los textos son provisionales y se limitan a la información de la etiqueta; las imágenes de campaña son conceptuales (recortes del collage generado) y pueden variar en detalles del envase. La sección de producto usa el recorte de la foto original. Verificar el arte final antes de publicar.
- `assets/detalle.webp` es un recurso adicional no cargado por la landing.

## Terminología de marca
Usar «malteada» en todas las descripciones de Chakula.
