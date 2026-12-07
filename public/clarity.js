/* Clarity: load only on public allowlisted routes after explicit analytics opt-in. */
(function(){
  if(window.tajiriClarityTrack)return;
  var id='zowcfelo2a';
  var paths=new Set(['/','/productos','/nuestra-historia','/galeria','/portafolio','/blog','/privacidad']);
  var campaigns=new Set(['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible']);
  var requested=false,stopped=false,script;
  function normalize(path){return path.replace(/\/index\.html$/, '').replace(/\/$/, '')||'/';}
  function eligible(path){path=normalize(path);return paths.has(path)||(path.startsWith('/campanas/')&&campaigns.has(path.slice(10)));}
  function allowed(){var values=document.cookie.split(';').map(function(v){return v.trim();}).filter(function(v){return v.startsWith('tajiri_consent_v4=');});return values.length===1&&['tajiri_consent_v4=analytics','tajiri_consent_v4=all'].includes(values[0]);}
  function signal(ok){window.clarity('consentv2',{ad_Storage:'denied',analytics_Storage:ok?'granted':'denied'});}
  function clearCookies(){['_clck','_clsk'].forEach(function(name){var suffix='=; Path=/; Max-Age=0; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');document.cookie=name+suffix;if(['www.productostajiri.com','productostajiri.com'].includes(location.hostname))document.cookie=name+suffix+'; Domain=productostajiri.com';});}
  function stop(){if(stopped)return;stopped=true;signal(false);window.clarity('stop');clearCookies();}
  function track(path){
    if(!allowed()||!eligible(path)||!eligible(location.pathname)){
      if(requested&&!stopped){stop();location.reload();}
      return;
    }
    if(stopped)return;
    if(requested)return;
    window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
    // Send the consent signal before loading the SDK. Do not authorize ad storage.
    signal(true);requested=true;window.tajiriClarityLoaded=true;
    script=document.createElement('script');script.async=true;script.src='https://www.clarity.ms/tag/'+id;
    script.onload=function(){if(!allowed()||!eligible(location.pathname)){stop();location.reload();}};
    script.onerror=function(){script.remove();requested=false;window.tajiriClarityLoaded=false;};
    document.head.appendChild(script);
  }
  window.tajiriClarityTrack=track;
  window.addEventListener('tajiri:consent',function(){track(location.pathname);});
  window.addEventListener('pageshow',function(){track(location.pathname);});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)track(location.pathname);});
  track(location.pathname);
})();
