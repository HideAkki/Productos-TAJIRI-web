# TAJIRI 2.0 — Auditoría de seguridad / Checkpoint 56

## Alcance y resultados
Revisión estática y pruebas aisladas del Checkpoint 55. No se probaron servicios reales ni se realizó un pentest. Diseño, HTML de las campañas, recursos públicos y dependencias conservados.

- API de analítica: límite de 512 bytes ya existente, ahora plazo de 3 segundos para leer el cuerpo y máximo de 12 escrituras simultáneas por proceso. Se conservan el límite de 180 por minuto por proceso, el tiempo máximo de consulta de 8 segundos, las rutas permitidas y la validación de consentimiento. Un cliente no navegador puede falsificar Origin y la cookie; las cifras siguen siendo estimadas y los límites no constituyen defensa distribuida contra bots. Configurar protección de tráfico en el hosting antes de publicar si es necesario.
- Dashboard: no carga los scripts de seguimiento en /admin; recarga antes de montar el acceso privado si un SDK de seguimiento fue solicitado en el mismo documento. No se guardan contraseñas ni tokens en almacenamiento persistente del navegador; el token se mantiene en memoria. Validación adicional de autorización, periodos y estructura de estadísticas; HTTP 401/403 invalida la sesión. El control de acceso real depende de los permisos RLS y RPC de Supabase, no del frontend.
- Adaptadores: HTTPS y sin credenciales incrustadas en URL para Supabase; rechazo de sb_secret_ como clave pública en los adaptadores; tratamiento defensivo de los registros de galería. Esto no protege una clave secreta configurada erróneamente como NEXT_PUBLIC_: debe evitarse en origen y rotarse si ya se expuso.
- HTTP: CSP parcial (base-uri, object-src, frame-ancestors y form-action), HSTS para productostajiri.com y www, conservando nosniff, Referrer-Policy, X-Frame-Options y Permissions-Policy. No es una CSP completa contra XSS; no se añadió script-src ni connect-src restrictivo sin validar Next y los SDK externos en un navegador real. Verificar cabeceras en despliegue HTTPS.
- Credenciales: escaneo heurístico del árbol de texto sin coincidencias de tokens Instagram, claves secretas Supabase o JWT largos. Solo se incluye .env.example. Los identificadores de Meta, GA4 y Clarity son públicos. El token Instagram compartido anteriormente debe renovarse antes de publicar; no enviarlo por chat ni incluirlo en ZIP/Git. No se accedió a cuentas externas.

## Verificación en tu entorno
1. Conserva .env.local de tu equipo. NEXT_PUBLIC_SUPABASE_ANON_KEY debe contener únicamente la clave publishable o anon; SUPABASE_SECRET_KEY e INSTAGRAM_ACCESS_TOKEN son exclusivamente de servidor. Configura variables en el hosting y usa HTTPS.
2. En Supabase > SQL Editor, ejecuta supabase/audit-readonly.sql (solo consultas, requiere que la instalación de analítica exista). Verifica RLS activo para gallery, tajiri_admins y tajiri_analytics_daily. Para tajiri_record_view: anon=false, authenticated=false, service_role=true. Para tajiri_analytics_summary: anon=false; authenticated puede ejecutar, pero una cuenta sin autorización debe ser rechazada. Las tablas de analítica y administradores no deben permitir escrituras a anon/authenticated. La galería debe conservar lectura pública; revisa sus permisos y políticas existentes. Revisa también los resultados de funciones SECURITY DEFINER accesibles: no todas son vulnerabilidades, pero requieren verificar finalidad y autorización. Si ya no hay otra app que escriba en gallery con roles del navegador, se puede aplicar supabase/gallery-readonly-optional.sql previa copia de seguridad y revisión de permisos de columnas, funciones y roles heredados. No ejecutar automáticamente.
3. En Supabase Auth, desactiva el registro público si ninguna otra aplicación lo necesita. Prueba acceso con cuenta autorizada, cuenta sin autorización y sin sesión. Usa contraseña única y MFA para cuentas de administración de proveedores. No compartas credenciales.
4. En el proyecto local, ejecuta:

```bash
npm ci
npm audit --omit=dev
npm audit
npm run test:backend
npm run build
npm run start
```

No uses npm audit fix --force indiscriminadamente. Revisar los avisos oficiales de Next.js y dependencias y aplicar versiones parcheadas compatibles cuando proceda. El lockfile actual fija Next 16.5.0 y React 19.3.1; no se modificaron versiones. La auditoría del registro npm falló por resolución DNS (EAI_AGAIN); no existe un resultado de vulnerabilidades verificable de este entorno.
5. En navegador de producción, comprobar que /admin no carga GA4, Meta ni Clarity y que no se registran visitas sin consentimiento. Comprobar cabeceras en Network, login/logout, galería/blog, campaña Chakula y eventos autorizados en cada proveedor. Probar la retirada del consentimiento y el botón Atrás. Medir Lighthouse antes del lanzamiento.

## Pruebas ejecutadas aquí
- 34/34 pruebas automatizadas: servicios simulados, no base real.
- TypeScript estricto de cuatro módulos backend/adaptadores, con declaración de entorno aislada; no equivale a comprobar todos los componentes Next.
- Comparación byte por byte de todos los archivos en public: intactos.
- No se ejecutó npm ci ni build: dependencias no instaladas y registro npm inaccesible.
- No se ejecutó SQL ni se cambiaron permisos en la base real.

Referencias: https://github.com/vercel/next.js/security/advisories ; https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/api/securing-your-api .
