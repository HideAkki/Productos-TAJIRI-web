# Checkpoint 55 — Rendimiento

## Cambios
- Se conservan los 103 WebP existentes, byte por byte. Se agregan 121 derivados WebP de resolución adaptativa (sin ampliar originales, calidad 86, alfa preservado) bajo `public/images/responsive/`. Los nombres incluyen el hash SHA-256 del contenido generado; Next.js solicita caché pública de un año e `immutable` solo para esa carpeta.
- `srcSet`/`sizes` en la Home, el catálogo, el logo, la 404 y las diez campañas. Las imágenes principales mantienen su prioridad y las de escenas posteriores mantienen carga diferida. Los candidatos se comparten cuando derivan del mismo archivo. Se especifican dimensiones intrínsecas en el catálogo y se corrigen dimensiones de algunas imágenes existentes para reservar espacio.
- La imagen de selección de sabor de LEACTIVA no usa `srcset`, porque su atributo `src` cambia al seleccionar un sabor. Se conserva el original de alta resolución del portafolio y se difiere la imagen del diálogo de ampliación.
- No se alteraron estilos CSS, textos, scripts de analítica, consentimiento, acceso a Supabase, consultas de Instagram ni el scroll de las campañas. No se añadieron dependencias, ni cambios SQL ni credenciales.

## Estimación del peso de las imágenes
Comparación del tamaño real de los archivos con el candidato nominal de `srcset` (primer ancho igual o superior al tamaño CSS declarado multiplicado por DPR). No es una medición de transferencia de red ni de tiempo de carga.

| Recurso | Original | Candidato nominal | Ahorro |
|---|---:|---:|---:|
| Nala Home, móvil 390 CSS px, DPR 1 | 155088 B | 51626 B | 66.7% |
| Nala Home, móvil 390 CSS px, DPR 2 | 155088 B | 106398 B | 31.4% |
| Ambas botellas de portada de Chakula, móvil 390 CSS px, DPR 2 | 289590 B | 122508 B | 57.7% |

El navegador puede elegir una resolución distinta por densidad, caché u otras condiciones. Los tamaños variantes aumentan el almacenamiento del despliegue en unos 5.19 MB decimales; esto no implica descargar todos los tamaños por visita. La mejora debe confirmarse en Network de DevTools, con caché deshabilitada para la primera carga. Para cargas repetidas, verificar las cabeceras de caché del hosting. Las resoluciones reducidas implican remuestreo/compresión de las copias adaptativas, no de las imágenes originales.

## Verificación local
- 29/29 pruebas Node exitosas (27 anteriores y dos nuevas).
- Transpilación sintáctica de 31 archivos TS/TSX con TypeScript global; esto no sustituye el chequeo de tipos completo ni el build de Next.js.
- Los originales fueron comparados byte a byte con el checkpoint 54; todos los derivados abren correctamente y coinciden con los anchos declarados.
- En una prueba HTML aislada de la campaña, las imágenes cargaron sin errores de JavaScript y conservaron los tamaños de sus cajas en resoluciones 390 y 1440. La prueba aislada usó imágenes inline y eligió los originales, por lo que no acredita la elección de candidatos en un servidor real. El entorno bloqueó navegación por HTTP y file://. No se ejecutó Lighthouse real.

## Comprobar en el equipo del desarrollador
1. Conservar `.env.local` fuera del ZIP. Instalar dependencias con `npm ci` si corresponde, ejecutar `npm run test:backend`, `npm run build` y `npm run start`.
2. En Chrome, abrir `/` y `/campanas/chakula/index.html` con DevTools > Network, marcar Disable cache y seleccionar emulación móvil de 390 px, DPR 2. Recargar y filtrar Img. Inspeccionar `currentSrc` y `Transferred`. Repetir con caché habilitada y comprobar los encabezados de los derivados. Verificar también escritorio y móvil físico con DPR alto.
3. Ejecutar Lighthouse en modo móvil y escritorio sobre el build de producción; medir con y sin consentimiento de analítica/publicidad (sin alterar datos reales innecesariamente). Anotar LCP, CLS y TBT; comprobar INP en uso real o CrUX cuando haya suficientes datos. Objetivos orientativos de Core Web Vitals en el percentil 75: LCP <= 2.5 s, CLS <= 0.1, INP <= 200 ms. No son resultados obtenidos.
4. Revisar nitidez de etiquetas, selección de sabor de LEACTIVA, desplazamiento de Chakula, menú, galería y blog. No utilizar el entorno dev como benchmark final. Si una imagen adaptativa no conserva la calidad requerida, ajustar `sizes` o elegir el original para ese caso.
