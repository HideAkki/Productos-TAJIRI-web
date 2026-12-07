/* Consent-scoped campaign attribution, per tab. No network calls or visitor IDs. */
(function(){
  if(window.tajiriAttribution)return;
  var keys=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id'];
  var ttl=30*60*1000, prefix='tajiri:attribution:';
  var pages=new Set(['/','/productos','/nuestra-historia','/galeria','/portafolio','/blog','/privacidad']);
  var products=new Set(['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible']);
  var memory={};
  function normalize(path){return path.replace(/\/index\.html$/, '').replace(/\/$/, '')||'/';}
  function eligible(path){path=normalize(path);return pages.has(path)||(path.startsWith('/campanas/')&&products.has(path.slice(10)));}
  function allowed(purpose){var v=document.cookie.split(';').map(function(s){return s.trim();}).filter(function(s){return s.startsWith('tajiri_consent_v4=');});return v.length===1&&(v[0]==='tajiri_consent_v4=all'||v[0]==='tajiri_consent_v4='+purpose)&&['analytics','marketing'].includes(purpose);}
  function clean(value){return typeof value==='string'&&value.length<=100&&/^[\p{L}\p{N}_. -]+$/u.test(value)&&value.trim()?value.trim():null;}
  function sanitize(input){var out={};keys.forEach(function(k){var v=clean(input[k]);if(v)out[k]=v;});return out;}
  function current(){var q=new URLSearchParams(location.search);var raw={};keys.forEach(function(k){var all=q.getAll(k);if(all.length===1)raw[k]=all[0];});return sanitize(raw);}
  function clear(p){delete memory[p];try{sessionStorage.removeItem(prefix+p);}catch(_){} }
  function read(p){var r=memory[p];try{var text=sessionStorage.getItem(prefix+p);if(text)r=JSON.parse(text);}catch(_){}return r;}
  function get(p){
    if(!allowed(p)){clear(p);return {};}
    if(!eligible(location.pathname))return {};
    var now=Date.now(), tags=current(), record=read(p);
    // A tagged arrival replaces the old campaign; never combine separate arrivals.
    if(Object.keys(tags).length){record={at:now,tags:tags};memory[p]=record;try{sessionStorage.setItem(prefix+p,JSON.stringify(record));}catch(_){} }
    if(!record||!Number.isFinite(record.at)||record.at>now||now-record.at>=ttl||!record.tags||typeof record.tags!=='object'){clear(p);return {};}
    return sanitize(record.tags);
  }
  function params(p){var tags=get(p),out={};Object.keys(tags).forEach(function(k){out['tj_'+k.slice(4)]=tags[k];});return out;}
  function sync(){get('analytics');get('marketing');}
  function event(e){
    if(!eligible(location.pathname)||!e.target||!e.target.closest)return null;
    var a=e.target.closest('a[href]');if(!a)return null;
    var u;try{u=new URL(a.href,location.origin);}catch(_){return null;}
    var path=normalize(location.pathname), dest=normalize(u.pathname);
    if(path==='/campanas/chakula'&&a.id==='cta'&&u.origin===location.origin&&dest==='/')return {kind:'cta'};
    if(u.protocol==='https:'&&u.hostname==='wa.me'&&u.pathname==='/573133761781')return {kind:'whatsapp'};
    if(u.origin===location.origin&&dest.startsWith('/campanas/')&&products.has(dest.slice(10))&&dest!==path&&dest!=='/campanas/chakula')return {kind:'product',product:dest.slice(10)};
    return null;
  }
  // Only carry allowlisted campaign parameters on the campaign's links to Home, and only with consent.
  function decorate(){
    if(normalize(location.pathname)!=='/campanas/chakula')return;
    var tags=allowed('analytics')?get('analytics'):allowed('marketing')?get('marketing'):{};
    document.querySelectorAll('a[data-tj-home]').forEach(function(a){var u=new URL('/',location.origin);Object.keys(tags).forEach(function(k){u.searchParams.set(k,tags[k]);});a.setAttribute('href',u.pathname+u.search);});
  }
  window.tajiriAttribution={get:get,params:params,current:current,event:event,sync:sync};
  function update(){sync();decorate();}
  window.addEventListener('tajiri:consent',update);
  window.addEventListener('pageshow',update);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',update,{once:true});else update();
})();
