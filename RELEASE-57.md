# TAJIRI 2.0 — Validación final / Checkpoint 57

**Candidato a lanzamiento, no certificado ni desplegado.** Este checkpoint conserva el código de aplicación y el diseño del 56. Solo añade la comprobación HTTP, estas instrucciones y un comando en package.json.

## Resultados de este entorno
- Node 22.16.0 y npm 10.9.2.
- 34/34 pruebas del backend, con servicios simulados.
- ZIP del 56 íntegro.
- 10 campañas: 345 referencias de recursos locales (`src`, `href`, `poster`, `srcset`) resueltas; 19 scripts inline y 7 scripts públicos con sintaxis JS válida. No es una prueba de comportamiento del navegador ni de CSS o enlaces externos.
- `npm run build` bloqueado: `next: not found`. El registro npm falla con `EAI_AGAIN`, por lo que no se instalaron dependencias ni se ejecutó Lighthouse o una auditoría real de npm. No se realizaron cambios en Supabase, Google, Meta, Clarity, Instagram ni hosting.

## 1. Preparar el proyecto local
Extraer el ZIP en otra carpeta, copiar el `.env.local` existente desde el proyecto anterior (sin compartirlo ni subirlo a Git) y abrir esa carpeta en VS Code. Node 22 LTS recomendado. Instalar exactamente el lockfile:

```bash
npm ci
npm run test:backend
npm run build
```

Si el build falla, conservar el error completo y no publicar. No sustituir dependencias indiscriminadamente. Ejecutar `npm audit --omit=dev` y `npm audit`; revisar avisos y aplicar correcciones compatibles, repetir pruebas y build si cambia el lockfile. No utilizar `npm audit fix --force` sin revisar.

## 2. Arrancar y comprobar HTTP
En una terminal, `npm run start`. En otra:

```bash
npm run check:release
```

El verificador comprueba las 8 rutas, las 10 campañas, 9 recursos públicos, sitemap, robots, 404 y API sin consentimiento. No inicia sesión ni genera eventos autorizados. No ejecuta JS de navegador. No sigue redirecciones para detectar rutas mal configuradas. Para comprobar un despliegue propio: `npm run check:release -- https://www.productostajiri.com` (una vez publicado el candidato). Si alguna comprobación falla, revisar el mensaje y el servidor. Next puede emitir HTTP 200 en respuestas de error ya transmitidas: comprobar específicamente el estado de la ruta inexistente en la compilación real. Un 200 con la 404 visual debe investigarse antes del lanzamiento.

## 3. Servicios y seguridad
- Revisar `.env.example` y `ANALYTICS.md`. Usar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (solo clave publicable); `SUPABASE_SECRET_KEY` e `INSTAGRAM_ACCESS_TOKEN` solo servidor. Renovar el token Instagram que fue compartido anteriormente. El ID y versión de Instagram se mantienen según la integración que funciona.
- Si el contador no se ha activado con el SQL actual, revisar y ejecutar `supabase/analytics-setup.sql` en el SQL Editor del proyecto correcto, previa copia de seguridad. Ejecutar `supabase/audit-readonly.sql` y revisar sus resultados según `SECURITY-56.md`. No ejecutar la revocación opcional de galería sin verificar otras aplicaciones.
- Probar `/admin` con cuenta autorizada, cuenta no autorizada y sin sesión; revisar que no se cargan SDK de terceros y que solo el servidor puede incrementar estadísticas. El login real es imprescindible.
- Revisar y aprobar la política de privacidad con Tajiri; configurar enmascaramiento estricto en Clarity y desactivar cambios de historial automáticos en GA4, según lo acordado.

## 4. Prueba manual (ventana privada)
- Home, Productos, Historia, Galería, Portafolio, Blog, Privacidad, 404 y las diez campañas. Ver datos reales en galería y blog; no basta el HTTP 200. Comprobar escritorio y móvil, menú, botón Atrás, scroll por escenas, simuladores, enlaces y CTA final de Chakula.
- Abrir DevTools > Network. Sin aceptar cookies y al rechazar: no deben salir peticiones a los tres proveedores ni registrarse visitas propias. Aceptar solo analítica: GA4 y Clarity, no Meta. Aceptar solo publicidad: Meta, no GA4/Clarity. Aceptar todo: los tres. Retirar consentimiento y confirmar que se detienen; revisar que `/admin` está excluido. Usar sesiones de prueba identificables o un entorno separado para no contaminar mediciones. `TAJIRI_ANALYTICS_ENABLED=false` solo desactiva el contador propio, no los SDK externos.
- Ver eventos reales en Meta Events Manager (Test Events), GA4 Tiempo real/DebugView y Clarity, según las guías del proyecto. Confirmar una vista por navegación y los clics en CTA y WhatsApp. Ningún clic equivale a una venta confirmada.

## 5. Lighthouse y publicación
Con `npm run start`, DevTools > Lighthouse > Mobile: medir Inicio y `/campanas/chakula/index.html`. Ejecutar por separado sin consentimiento y con consentimiento; guardar informes. Objetivos orientativos LCP <= 2.5 s, CLS <= 0.1 e INP <= 200 ms en datos reales (Lighthouse de laboratorio usa TBT como aproximación a interactividad; no certifica INP de campo). No hay puntuaciones medidas aquí.

Publicar solo tras superar build, revisión de dependencias, rutas, permisos y pruebas reales. Usar hosting que ejecute Next.js en servidor (no exportación estática: Supabase, Instagram y API requieren servidor). Mantener el dominio y el despliegue anterior como rollback. Configurar las variables de entorno en el hosting antes de conectar el dominio, verificar HTTPS y las rutas; comprobar la landing con UTM y actualizar el destino de Meta solo cuando la nueva web esté accesible. No cambiar DNS sin confirmar plataforma, registros existentes y rollback.
