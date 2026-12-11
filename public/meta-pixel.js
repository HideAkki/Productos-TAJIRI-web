/* Meta advertising measurement. Never insert the external SDK before explicit marketing consent. */
(function () {
  if (window.tajiriMetaTrack) return;
  var pixel = '1151851147387994';
  var paths = new Set(['/', '/productos', '/nuestra-historia', '/galeria', '/portafolio', '/blog', '/privacidad']);
  var campaigns = new Set(['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible']);
  var loading = false, sdkReady = false, initialized = false, granted = false, last = null;
  function normalize(path) {return path.replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';}
  function eligible(path) {return paths.has(path) || (path.startsWith('/campanas/') && campaigns.has(path.slice(10)));}
  function allowed() {
    var values = document.cookie.split(';').map(function(v){return v.trim();}).filter(function(v){return v.startsWith('tajiri_consent_v4=');});
    return values.length === 1 && ['tajiri_consent_v4=all','tajiri_consent_v4=marketing'].includes(values[0]);
  }
  function clearCookies() {
    ['_fbp','_fbc'].forEach(function(name){
      var suffix='; Path=/; Max-Age=0; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
      document.cookie=name+'='+suffix;
      if (location.hostname==='www.productostajiri.com'||location.hostname==='productostajiri.com') document.cookie=name+'='+suffix+'; Domain=productostajiri.com';
    });
  }
  function attributed(data){return Object.assign({},window.tajiriAttribution?.params('marketing')||{},data);}
  function track(path) {
    path=normalize(path);
    if (!allowed() || !eligible(path)) {
      if (granted && typeof window.fbq==='function') window.fbq('consent','revoke');
      granted=false;last=null;
      if (!allowed() && window.tajiriMetaLoaded) clearCookies();
      return;
    }
    if (!initialized && sdkReady) initialize();
    if (!initialized) {
      if (loading) return;
      // The provided standard Meta bootstrap, with initialization deferred until load.
      if (!window.fbq) {
        var n=window.fbq=function(){if(n.callMethod)n.callMethod.apply(n,arguments);else n.queue.push(arguments);};
        if (!window._fbq) window._fbq=n;
        n.push=n;n.loaded=true;n.version='2.0';n.queue=[];
      }
      loading=true;window.tajiriMetaLoaded=true;
      var script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';
      script.onload=function(){
        loading=false;sdkReady=true;
        if (!allowed() || !eligible(normalize(location.pathname))) return;
        initialize();track(location.pathname);
      };
      script.onerror=function(){loading=false;script.remove();};
      document.head.appendChild(script);
      return;
    }
    if (!granted) {window.fbq('consent','grant');granted=true;}
    if (last===path) return;
    last=path;
    window.fbq('trackSingle',pixel,'PageView');
    if (path.startsWith('/campanas/')) {var slug=path.slice(10);window.fbq('trackSingle',pixel,'ViewContent',attributed({content_name:slug==='chakula'?'Chakula Premium Cacao y Café':slug,content_category:'Productos Tajiri',content_ids:[slug],content_type:'product'}));}
  }
  function initialize(){
    if(initialized)return;
    window.fbq('consent','grant');granted=true;
    window.fbq('set','autoConfig',false,pixel);
    window.fbq('init',pixel);initialized=true;
  }
  window.tajiriMetaTrack=track;
  window.addEventListener('tajiri:consent',function(){track(location.pathname);});
  window.addEventListener('pageshow',function(){track(location.pathname);});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)track(location.pathname);});
  document.addEventListener('click',function(e){
    if(!eligible(normalize(location.pathname))||!allowed()||!initialized||!granted)return;
    var action=window.tajiriAttribution?.event(e);if(!action)return;
    if(action.kind==='cta')window.fbq('trackSingleCustom',pixel,'ChakulaConocerMas',attributed({content_name:'Chakula Premium Cacao y Café'}));
    if(action.kind==='whatsapp')window.fbq('trackSingleCustom',pixel,'WhatsAppClick',attributed({contact_method:'whatsapp'}));
    if(action.kind==='product')window.fbq('trackSingleCustom',pixel,'ProductClick',attributed({content_ids:[action.product]}));
  },true);
  track(location.pathname);
})();
