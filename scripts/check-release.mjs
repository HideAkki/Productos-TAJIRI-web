// HTTP smoke checks. No browser, third-party tracking, auth, or authorized analytics writes.
// Run only against your own Tajiri deployment.
const origin = new URL(process.argv[2] || 'http://localhost:3000');
if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
  console.error('Indica solo el origen HTTP(S), sin credenciales, ruta ni parámetros.');
  process.exit(2);
}
const pages = ['/', '/productos', '/nuestra-historia', '/galeria', '/portafolio', '/blog', '/privacidad', '/admin'];
const campaigns = ['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible'].map(x=>`/campanas/${x}/index.html`);
const assets = ['/consent.css','/consent.js','/analytics.js','/attribution.js','/ga4.js','/meta-pixel.js','/clarity.js','/images/brand/nala.webp','/images/brand/nala-404.webp'];
let passed=0, failed=0;
function assert(ok, message){if(!ok)throw new Error(message);}
async function run(name,fn){try{await fn();passed++;console.log('OK   '+name);}catch(e){failed++;console.error('FAIL '+name+': '+e.message);}}
async function request(path,init={}){return fetch(new URL(path,origin),{...init,redirect:'manual',signal:AbortSignal.timeout(35000)});}
function status(res,want){assert(res.status===want,`HTTP ${res.status}; esperado ${want}`);}
function headers(res){assert(res.headers.get('x-content-type-options')==='nosniff','Falta nosniff');assert(/frame-ancestors\s+'self'/.test(res.headers.get('content-security-policy')||''),'Falta frame-ancestors');}
for(const path of [...pages,...campaigns])await run(path,async()=>{const res=await request(path);status(res,200);headers(res);assert((res.headers.get('content-type')||'').includes('text/html'),'No es HTML');if(path==='/admin'){assert(/noindex/.test(res.headers.get('x-robots-tag')||''),'Falta noindex');assert(/no-store/.test(res.headers.get('cache-control')||''),'Falta no-store');}if(path===campaigns[0])assert(/noindex/.test(res.headers.get('x-robots-tag')||''),'Falta noindex de campaña');const html=await res.text();assert(html.includes('TAJIRI'),'Falta identificación Tajiri');});
for(const path of assets)await run(path,async()=>{const res=await request(path);status(res,200);const type=res.headers.get('content-type')||'';assert(path.endsWith('.webp')?type.includes('image/'):path.endsWith('.css')?type.includes('text/css'):type.includes('javascript'),'Tipo de recurso incorrecto');await res.arrayBuffer();});
await run('sitemap.xml',async()=>{const res=await request('/sitemap.xml');status(res,200);const xml=await res.text();assert(xml.includes('<urlset'),'No es sitemap');assert(!xml.includes('/campanas/chakula/index.html')&&!xml.includes('/admin'),'Incluye ruta excluida');for(const path of campaigns.slice(1))assert(xml.includes(path),'Falta '+path);});
await run('robots.txt',async()=>{const res=await request('/robots.txt');status(res,200);assert((await res.text()).includes('sitemap.xml'),'Falta referencia al sitemap');});
await run('404 personalizada',async()=>{const res=await request('/tajiri-prueba-ruta-inexistente-57');status(res,404);assert((await res.text()).includes('esta página se perdió'),'Falta página de Nala');});
await run('API sin consentimiento (sin escritura)',async()=>{const res=await request('/api/analytics',{method:'POST',headers:{origin:origin.origin,'content-type':'application/json','sec-fetch-site':'same-origin'},body:JSON.stringify({path:'/',entry:true})});status(res,204);assert(/no-store/.test(res.headers.get('cache-control')||''),'Falta no-store');});
console.log(`\n${passed} correctas · ${failed} fallidas. Solo HTTP; no valida renderizado, login ni integraciones reales.`);
if(failed)process.exitCode=1;
