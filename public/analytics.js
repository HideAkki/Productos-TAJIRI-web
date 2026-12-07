/* Anonymous aggregate counts. No visitor identifier is generated or transmitted. */
(function () {
  if (window.tajiriTrack) return;
  var paths = new Set(['/', '/productos', '/nuestra-historia', '/galeria', '/portafolio', '/blog']);
  var campaigns = new Set(['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible']);
  var lastPath = null, memoryTime = 0;
  window.tajiriTrack = function (path) {
    path = path.replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';
    var consent = document.cookie.split(';').map(function(v){return v.trim();}).filter(function(v){return v.startsWith('tajiri_consent_v4=');});
    if (consent.length !== 1 || !['tajiri_consent_v4=analytics','tajiri_consent_v4=all'].includes(consent[0])) return;
    if (lastPath === path) return;
    lastPath = path;
    if (!paths.has(path) && !(path.startsWith('/campanas/') && campaigns.has(path.slice(10)))) return;
    // Count entries per tab, after 30 minutes without a recorded page view.
    var now = Date.now(), last = memoryTime;
    try { last = Number(sessionStorage.getItem('tajiri:last-page') || 0); } catch (_) {}
    var entry = !last || now - last >= 30 * 60 * 1000;
    memoryTime = now;
    try { sessionStorage.setItem('tajiri:last-page', String(now)); } catch (_) {}
    fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:path,entry:entry}),keepalive:true,credentials:'same-origin'}).catch(function(){});
  };
  window.addEventListener('tajiri:consent',function(){window.tajiriTrack(location.pathname);});
  window.addEventListener('pageshow',function(){window.tajiriTrack(location.pathname);});
  window.tajiriTrack(location.pathname);
})();
