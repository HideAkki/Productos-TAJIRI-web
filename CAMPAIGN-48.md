# Campaña de Meta · Chakula Premium Cacao y Café

Ruta pública por enlace directo: `/campanas/chakula/index.html`. No está en el menú, catálogo ni sitemap; incluye `noindex, follow` y cabecera X-Robots-Tag. No es una página privada.

Seis escenas, selector de sabor en la simulación 1:2 (un extracto a elección + dos partes de leche), CTA «Conocer más» al inicio. Conserva parámetros UTM estándar en el enlace, sin registrar nuevos identificadores ni implementar Meta Pixel. Las imágenes se reutilizan de las campañas aprobadas.

Para activar el conteo en una base ya configurada, ejecutar `supabase/analytics-chakula.sql` en SQL Editor. Si se instala desde cero, `supabase/analytics-setup.sql` ya incluye la ruta. Mantener la configuración del Checkpoint 41. No se ha ejecutado la migración contra Supabase real.

Ejemplo: `https://www.productostajiri.com/campanas/chakula/index.html?utm_source=meta&utm_medium=paid_social&utm_campaign=chakula` (funcionará al desplegar el proyecto).
