/* Google Analytics 4: explicit analytics opt-in; manual pageviews, no GTM container. */
(function () {
  if (window.tajiriGATrack) return;
  var id = 'G-K494XRHM5Q';
  var disable = 'ga-disable-' + id;
  var paths = new Set(['/', '/productos', '/nuestra-historia', '/galeria', '/portafolio', '/blog', '/privacidad']);
  var campaigns = new Set(['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible']);
  var loading = false, ready = false, initialized = false, granted = false, last = null;
  var denied = {analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  var consent = Object.assign({},denied,{analytics_storage:'granted'});
  function normalize(path){return path.replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';}
  function eligible(path){return paths.has(path)||(path.startsWith('/campanas/')&&campaigns.has(path.slice(10)));}
  function allowed(){var values=document.cookie.split(';').map(function(v){return v.trim();}).filter(function(v){return v.startsWith('tajiri_consent_v4=');});return values.length===1&&['tajiri_consent_v4=analytics','tajiri_consent_v4=all'].includes(values[0]);}
  function clearCookies(){document.cookie.split(';').map(function(v){return v.trim().split('=')[0];}).filter(function(n){return n==='_ga'||/^_ga_[A-Za-z0-9]+$/.test(n);}).forEach(function(n){var suffix='=; Path=/; Max-Age=0; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');document.cookie=n+suffix;if(location.hostname==='www.productostajiri.com'||location.hostname==='productostajiri.com')document.cookie=n+suffix+'; Domain=productostajiri.com';});}
  function safeLocation(path){var url=new URL(path,location.origin);var tags=window.tajiriAttribution?.current()||{};Object.keys(tags).forEach(function(key){url.searchParams.set(key,tags[key]);});return url.href;}
  function attributed(data){return Object.assign({send_to:id},window.tajiriAttribution?.params('analytics')||{},data);}
  function safeReferrer(){try{var u=new URL(document.referrer);if(u.origin===location.origin){var p=normalize(u.pathname);return eligible(p)?u.origin+p:'';}return /^https?:$/.test(u.protocol)?u.origin+'/':'';}catch(_){return '';}}
  function gtag(){window.dataLayer.push(arguments);}
  function init(){if(initialized)return;window[disable]=false;gtag('consent','update',consent);granted=true;gtag('js',new Date());gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:safeLocation(normalize(location.pathname)),page_referrer:safeReferrer()});initialized=true;}
  function track(path){
    path=normalize(path);
    if(!allowed()||!eligible(path)){
      window[disable]=true;
      if(granted){gtag('consent','update',denied);granted=false;}
      last=null;if(!allowed()&&window.tajiriGALoaded)clearCookies();return;
    }
    if(!initialized&&ready)init();
    if(!initialized){
      if(loading)return;
      // Only create the queue and request the SDK after opt-in on a public route.
      window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||gtag;
      gtag('consent','default',denied);window[disable]=false;
      loading=true;window.tajiriGALoaded=true;
      var script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+id;
      script.onload=function(){loading=false;ready=true;if(!allowed()||!eligible(normalize(location.pathname)))return;init();track(location.pathname);};
      script.onerror=function(){loading=false;script.remove();};document.head.appendChild(script);return;
    }
    window[disable]=false;if(!granted){gtag('consent','update',consent);granted=true;}
    if(last===path)return;
    var previous=last;last=path;
    gtag('event','page_view',attributed({page_location:safeLocation(path),page_referrer:previous?location.origin+previous:safeReferrer(),page_title:document.title}));
    if(path.startsWith('/campanas/')){var slug=path.slice(10);gtag('event','view_item',attributed({items:[{item_id:slug==='chakula'?'chakula-premium':slug,item_name:slug==='chakula'?'Chakula Premium Cacao y Café':slug}]}));}
  }
  window.tajiriGATrack=track;
  window.addEventListener('tajiri:consent',function(){track(location.pathname);});
  window.addEventListener('pageshow',function(){track(location.pathname);});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)track(location.pathname);});
  document.addEventListener('click',function(e){
    var path=normalize(location.pathname);if(!allowed()||!eligible(path)||!initialized||!granted)return;
    var action=window.tajiriAttribution?.event(e);if(!action)return;
    if(action.kind==='cta')gtag('event','chakula_conocer_mas',attributed({page_location:safeLocation(path),campaign_name:'chakula'}));
    if(action.kind==='whatsapp')gtag('event','whatsapp_click',attributed({page_location:safeLocation(path),contact_method:'whatsapp'}));
    if(action.kind==='product')gtag('event','select_item',attributed({items:[{item_id:action.product}],page_location:safeLocation(path)}));
  },true);
  track(location.pathname);
})();
