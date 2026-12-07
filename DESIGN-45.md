# Fase 04 — Transiciones entre páginas

- CSS nativo View Transitions en las seis páginas públicas que usan SiteHeader.
- Salida de 190 ms, entrada de 320 ms y desplazamiento de 9 px; encabezado separado para evitar que se desplace junto al contenido.
- Navegación normal, sin interceptar enlaces ni introducir temporizadores. Si el navegador no admite transiciones entre documentos, la navegación es normal.
- Respeta prefers-reduced-motion. El panel privado se excluye.
- Las campañas HTML conservan el comportamiento anterior y la restauración de posición de la Home.
- La demo multipágina usa la misma hoja de estilos; la vista autocontenida utiliza startViewTransition al cambiar de sección mediante hash, sin animar anclas de la misma sección.
- No modifica integraciones ni añade dependencias.
