import { test } from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { POST } from '../src/app/api/analytics/route.ts';
import { getInstagramPosts } from '../src/components/blog/blog-data.ts';
import { getGalleryImages, thumbnailFor } from '../src/components/gallery/gallery-data.ts';
import { makeAnalyticsAPI, SessionExpiredError } from '../src/components/analytics/api.ts';
const endpoint = 'https://www.productostajiri.com/api/analytics';
const req = (body, headers={}) => new Request(endpoint, {method:'POST', headers:{origin:'https://www.productostajiri.com','sec-fetch-site':'same-origin','content-type':'application/json',cookie:'tajiri_consent_v4=analytics',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
const valid = {path:'/',entry:true};
process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY='sb_publishable_test';
process.env.SUPABASE_SECRET_KEY='sb_secret_test';
const originalFetch=globalThis.fetch;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
test('analytics: reject cross-site, malformed, oversized, extra fields, private routes',async()=>{
  globalThis.fetch=()=>{throw Error('must not fetch')};
  assert.equal((await POST(req(valid,{origin:'https://external.test'}))).status,403);
  assert.equal((await POST(req(valid,{'sec-fetch-site':'cross-site'}))).status,403);
  assert.equal((await POST(req(valid,{'content-type':'text/plain'}))).status,415);
  assert.equal((await POST(req('{'))).status,400);
  assert.equal((await POST(req('x'.repeat(513)))).status,413);
  assert.equal((await POST(req({path:'/',entry:true,extra:1}))).status,400);
  assert.equal((await POST(req({path:'/admin',entry:true}))).status,400);
  assert.equal((await POST(req({path:'/',entry:1}))).status,400);
});
test('analytics: no consent, denial and ambiguous cookie never write',async()=>{
  globalThis.fetch=()=>{throw Error('must not fetch')};
  for(const cookie of ['', 'tajiri_consent_v1=analytics', 'tajiri_consent_v4=marketing', 'tajiri_consent_v4=essential', 'tajiri_consent_v4=analytics; tajiri_consent_v4=essential', 'other=tajiri_consent_v4=analytics']) assert.equal((await POST(req(valid,{cookie}))).status,204);
});
test('analytics: missing key fails closed; disabled mode does not write',async()=>{
  delete process.env.SUPABASE_SECRET_KEY;
  assert.equal((await POST(req(valid))).status,503);
  process.env.TAJIRI_ANALYTICS_ENABLED='false';
  assert.equal((await POST(req(valid))).status,204);
  delete process.env.TAJIRI_ANALYTICS_ENABLED;
  process.env.SUPABASE_SECRET_KEY='sb_secret_test';
});
test('analytics: sends only aggregate event via server key',async()=>{
  globalThis.fetch=async(url,init)=>{
    assert.equal(String(url),'https://example.supabase.co/rest/v1/rpc/tajiri_record_view');
    assert.equal(init.headers.apikey,'sb_secret_test');
    assert.deepEqual(JSON.parse(init.body),{p_path:'/',p_entry:true});
    assert.equal(init.redirect,'error');return new Response(null,{status:204});
  };
  const response=await POST(req(valid)); assert.equal(response.status,204);assert.equal(response.headers.get('cache-control'),'no-store');
});
test('analytics: accepts loopback aliases on a local HTTP request',async()=>{
  globalThis.fetch=async()=>new Response(null,{status:204});
  const localRequest = new Request('http://127.0.0.1:3000/api/analytics',{
    method:'POST',
    headers:{
      origin:'http://localhost:3000',
      'sec-fetch-site':'same-origin',
      'content-type':'application/json',
      cookie:'tajiri_consent_v4=analytics',
    },
    body:JSON.stringify(valid),
  });
  assert.equal((await POST(localRequest)).status,204);
});
test('analytics: combined Chakula campaign accepted',async()=>{
  globalThis.fetch=async(url,init)=>{assert.deepEqual(JSON.parse(init.body),{p_path:'/campanas/chakula',p_entry:true});return new Response(null,{status:204});};
  assert.equal((await POST(req({path:'/campanas/chakula',entry:true}))).status,204);
});
test('analytics: upstream failure is service unavailable',async()=>{
  globalThis.fetch=async()=>new Response(null,{status:500});assert.equal((await POST(req(valid))).status,503);
  globalThis.fetch=async()=>{throw Error('network')};assert.equal((await POST(req(valid))).status,503);
});
test('instagram: missing token, valid video, and unsafe links',async()=>{
  delete process.env.INSTAGRAM_ACCESS_TOKEN;assert.equal((await getInstagramPosts()).status,'unconfigured');
  process.env.INSTAGRAM_ACCESS_TOKEN='test-only';
  globalThis.fetch=async(url,init)=>{assert.equal(url.hostname,'graph.instagram.com');assert.equal(init.headers.Authorization,'Bearer test-only');assert.equal(url.searchParams.has('access_token'),false);return json({data:[{id:'1',media_type:'VIDEO',thumbnail_url:'https://cdn.test/a.jpg',permalink:'https://www.instagram.com/p/abc/',caption:'Hola'},{id:'2',permalink:'https://bad.test/'},null]});};
  const result=await getInstagramPosts();assert.equal(result.status,'ready');assert.equal(result.posts.length,1);assert.equal(result.posts[0].image,'https://cdn.test/a.jpg');
});
test('gallery: bounded keyset pages, same-date tie break and undated tail', async () => {
  const date = '2026-12-01';
  const url = 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg';
  const rows = Array.from({length: 25}, (_, i) => ({
    id: 25 - i, title: 'Foto', description: null, date: i < 13 ? date : null, image_url: url,
  }));
  const queries = [];
  globalThis.fetch = async (endpoint, init) => {
    assert.equal(init.method, undefined);
    assert.equal(endpoint.pathname, '/rest/v1/gallery');
    const query = endpoint.searchParams;
    queries.push(query);
    assert.equal(query.get('limit'), '13');
    assert.equal(query.get('order'), 'date.desc.nullslast,id.desc');
    assert.equal(query.get('image_url'), 'ilike.https://*');
    return json(rows.slice((queries.length - 1) * 12, (queries.length - 1) * 12 + 13));
  };
  const first = await getGalleryImages();
  assert.equal(queries.length, 1);
  assert.equal(first.images.length, 12);
  assert.deepEqual(first.next, {id:'14', date});
  assert.equal(first.images[0].thumbnail, 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_640/v1/a.jpg');
  const second = await getGalleryImages(first.next);
  assert.equal(queries[1].get('or'), '(date.lt.2026-12-01,and(date.eq.2026-12-01,id.lt."14"),date.is.null)');
  assert.deepEqual(second.next, {id:'2', date:null});
  const last = await getGalleryImages(second.next);
  assert.equal(queries[2].get('date'), 'is.null');
  assert.equal(queries[2].get('id'), 'lt.2');
  assert.equal(last.images.length, 1);
  assert.equal(last.next, null);
  assert.equal(thumbnailFor('https://example.test/a.jpg'),'https://example.test/a.jpg');
  globalThis.fetch = async () => json([{id:1,image_url:'javascript:invalid'}]);
  assert.deepEqual(await getGalleryImages(), {images:[],next:null});
});
test('dashboard: non-admin denied and expired token rejected',async()=>{
  const api=makeAnalyticsAPI('https://example.supabase.co','sb_publishable_test');
  globalThis.fetch=async(url)=>url.pathname.startsWith('/auth/')?json({access_token:'jwt',user:{email:'test@example.test'}}):json([]);
  await assert.rejects(api.login('test@example.test','test'),/no está autorizada/);
  globalThis.fetch=async(url)=>url.pathname.startsWith('/auth/')?json({access_token:'jwt'}):url.pathname.endsWith('tajiri_admins')?json([{user_id:'x'}]):json({},401);
  await api.login('test@example.test','test');await assert.rejects(api.summary(7),SessionExpiredError);
});
test('SQL restricts increment to service role and all ten campaigns track',()=>{
  const sql=readFileSync(new URL('../supabase/analytics-setup.sql',import.meta.url),'utf8');
  assert.match(sql,/grant execute on function public\.tajiri_record_view\(text,boolean\) to service_role;/);
  assert.doesNotMatch(sql,/grant execute on function public\.tajiri_record_view\(text,boolean\) to anon/);
  const folders=readdirSync(new URL('../public/campanas/',import.meta.url));assert.equal(folders.length,10);
  for(const folder of folders){const page=readFileSync(new URL(`../public/campanas/${folder}/index.html`,import.meta.url),'utf8');assert.match(page,/analytics\.js/);assert.match(page,/consent\.js/);assert.match(page,/meta-pixel\.js/);assert.match(page,/rel="canonical"/);}
});
test('security: stalled request body expires without calling Supabase',async()=>{
  globalThis.fetch=()=>{throw Error('must not fetch')};
  let cancelled=false;
  const body=new ReadableStream({cancel(){cancelled=true;}});
  const r=new Request(endpoint,{method:'POST',duplex:'half',headers:{origin:'https://www.productostajiri.com','content-type':'application/json',cookie:'tajiri_consent_v4=analytics'},body});
  const response=await POST(r);assert.equal(response.status,400);assert.equal(cancelled,true);
});
test('security: analytics limits concurrent writes and releases slots after failures',async()=>{
  const pending=[];globalThis.fetch=()=>new Promise(resolve=>pending.push(resolve));
  const calls=Array.from({length:12},()=>POST(req(valid)));
  for(let i=0;i<100&&pending.length<12;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(pending.length,12);assert.equal((await POST(req(valid))).status,429);
  pending.forEach(resolve=>resolve(new Response(null,{status:500})));
  assert.ok((await Promise.all(calls)).every(r=>r.status===503));
  globalThis.fetch=async()=>new Response(null,{status:204});assert.equal((await POST(req(valid))).status,204);
});
test('security: no cleartext or secret keys on the browser-facing Supabase adapter',async()=>{
  globalThis.fetch=()=>{throw Error('must not fetch')};
  await assert.rejects(makeAnalyticsAPI('http://example.supabase.co','sb_publishable_test').login('a','b'),/Configuración pública/);
  await assert.rejects(makeAnalyticsAPI('https://example.supabase.co','sb_secret_test').login('a','b'),/Configuración pública/);
});
test('security: dashboard validates authorization and summary shape',async()=>{
  const api=makeAnalyticsAPI('https://example.supabase.co','sb_publishable_test');
  globalThis.fetch=async(url)=>url.pathname.startsWith('/auth/')?json({access_token:'jwt'}):json({length:1});
  await assert.rejects(api.login('a','b'),/no está autorizada/);
  globalThis.fetch=async(url)=>url.pathname.startsWith('/auth/')?json({access_token:'jwt'}):url.pathname.endsWith('tajiri_admins')?json([{user_id:'x'}]):json({views:4,entries:8,today:'2026-12-06',days:[],pages:[]});
  await api.login('a','b');await assert.rejects(api.summary(30),/Respuesta de estadísticas inválida/);await assert.rejects(api.summary(365),/Periodo inválido/);
  globalThis.fetch=async()=>json({},403);await assert.rejects(api.summary(30),SessionExpiredError);
});
test('security: private dashboard excludes all tracking loaders and has partial CSP',()=>{
  const tracker=readFileSync(new URL('../src/components/analytics/Tracker.tsx',import.meta.url),'utf8');
  const dashboard=readFileSync(new URL('../src/components/analytics/Dashboard.tsx',import.meta.url),'utf8');
  const config=readFileSync(new URL('../next.config.ts',import.meta.url),'utf8');
  assert.match(tracker,/return null;\s*return <><Script/);
  assert.match(dashboard,/w\.tajiriClarityLoaded\s*\|\|\s*w\.tajiriGALoaded\s*\|\|\s*w\.tajiriMetaLoaded/);
  assert.match(config,/Content-Security-Policy/);assert.match(config,/object-src 'none'/);assert.match(config,/frame-ancestors 'self'/);
});
test('analytics: per-process ceiling rejects excess traffic',async()=>{
  globalThis.fetch=async()=>new Response(null,{status:204});
  let blocked=false; for(let i=0;i<181;i++){const r=await POST(req(valid));if(r.status===429){assert.equal(r.headers.get('retry-after'),'60');blocked=true;break;}assert.equal(r.status,204);}assert.ok(blocked);
  globalThis.fetch=originalFetch;
});

test('browser tracker: default denied, opt-in, deduplication and revocation',()=>{
  const events=[], store=new Map(), listeners={};let cookie='';
  const window={addEventListener:(type,fn)=>{listeners[type]=fn;}};
  const location={pathname:'/campanas/chakula/index.html'};
  runInNewContext(readFileSync(new URL('../public/analytics.js',import.meta.url),'utf8'),{window,location,document:{get cookie(){return cookie;}},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},fetch:(url,init)=>{events.push(JSON.parse(init.body));return Promise.resolve();}});
  assert.equal(events.length,0);assert.equal(store.size,0);
  cookie='tajiri_consent_v4=essential';listeners['tajiri:consent']();assert.equal(events.length,0);
  cookie='tajiri_consent_v4=analytics';listeners['tajiri:consent']();assert.deepEqual(events,[{path:'/campanas/chakula',entry:true}]);
  window.tajiriTrack(location.pathname);assert.equal(events.length,1);
  location.pathname='/';window.tajiriTrack('/');assert.equal(events.length,2);assert.equal(events[1].entry,false);
  cookie='tajiri_consent_v4=essential';window.tajiriTrack('/productos');assert.equal(events.length,2);
});

function pixelHarness(path, initialCookie='') {
  let cookie=initialCookie;const scripts=[],events=[],listeners={},docListeners={};
  const location={pathname:path,hostname:'www.productostajiri.com',protocol:'https:',origin:'https://www.productostajiri.com',search:'?utm_source=meta&utm_campaign=chakula'};
  const window={addEventListener:(name,fn)=>{listeners[name]=fn;}};
  const document={get cookie(){return cookie;},set cookie(v){/* record simulated expiry without mutating consent */},head:{appendChild:s=>scripts.push(s)},createElement:()=>({remove(){}}),addEventListener:(name,fn)=>{docListeners[name]=fn;}};
  attachAttribution(window,document,location);
  runInNewContext(readFileSync(new URL('../public/meta-pixel.js',import.meta.url),'utf8'),{window,document,location});
  return {window,location,scripts,events,change(value){cookie=value;listeners['tajiri:consent']();},load(){window.fbq.callMethod=(...args)=>events.push(args);scripts.at(-1).onload();},click(href='/',id='cta'){docListeners.click({target:{closest:s=>s==='a[href]'?{href,id}:null}});}};
}
test('Meta: no SDK or event before marketing permission; old consent never authorizes it',()=>{
  const h=pixelHarness('/campanas/chakula/index.html');
  for(const cookie of ['', 'tajiri_consent_v1=analytics','tajiri_consent_v4=essential','tajiri_consent_v4=analytics','tajiri_consent_v4=all; tajiri_consent_v4=essential']) {h.change(cookie);h.click();assert.equal(h.scripts.length,0);}
  h.change('tajiri_consent_v4=marketing');assert.equal(h.scripts.length,1);assert.equal(h.scripts[0].src,'https://connect.facebook.net/en_US/fbevents.js');assert.equal(h.events.length,0);
  h.load();assert.deepEqual(h.events.map(a=>Array.from(a).slice(0,3)),[['consent','grant'],['set','autoConfig',false],['init','1151851147387994'],['trackSingle','1151851147387994','PageView'],['trackSingle','1151851147387994','ViewContent']]);
  h.window.tajiriMetaTrack(h.location.pathname);assert.equal(h.events.length,5);
  h.click();assert.equal(h.events.at(-1)[2],'ChakulaConocerMas');
  h.change('tajiri_consent_v4=analytics');assert.deepEqual(h.events.at(-1),['consent','revoke']);const count=h.events.length;h.click();assert.equal(h.events.length,count);
});
test('Meta: admin excluded, SPA route tracking, no initialization after withdrawal while SDK loads',()=>{
  const h=pixelHarness('/admin','tajiri_consent_v4=all');assert.equal(h.scripts.length,0);
  h.location.pathname='/';h.window.tajiriMetaTrack('/');assert.equal(h.scripts.length,1);
  h.change('tajiri_consent_v4=essential');h.load();assert.equal(h.events.length,0);
  h.change('tajiri_consent_v4=all');assert.equal(h.scripts.length,1);assert.equal(h.events.at(-1)[2],'PageView');
  h.location.pathname='/productos';h.window.tajiriMetaTrack('/productos');assert.equal(h.events.filter(a=>a[2]==='PageView').length,2);
  h.location.pathname='/admin';h.window.tajiriMetaTrack('/admin');assert.deepEqual(h.events.at(-1),['consent','revoke']);
});
test('browser analytics: marketing-only excludes first-party counter, all enables it',()=>{
  let cookie='tajiri_consent_v4=marketing';const hits=[],listeners={};const window={addEventListener:(n,f)=>listeners[n]=f};
  runInNewContext(readFileSync(new URL('../public/analytics.js',import.meta.url),'utf8'),{window,location:{pathname:'/'},document:{get cookie(){return cookie;}},sessionStorage:{getItem:()=>null,setItem:()=>{}},fetch:(url,init)=>{hits.push(JSON.parse(init.body));return Promise.resolve();}});
  assert.equal(hits.length,0);cookie='tajiri_consent_v4=all';listeners['tajiri:consent']();assert.equal(hits.length,1);
});

function gaHarness(path, initialCookie='') {
  let cookie=initialCookie;const scripts=[],listeners={},docListeners={},expired=[];
  const location={pathname:path,hostname:'www.productostajiri.com',origin:'https://www.productostajiri.com',protocol:'https:',search:'?utm_source=meta&utm_campaign=chakula&private=omit'};
  const window={addEventListener:(name,fn)=>{listeners[name]=fn;}};
  const document={get cookie(){return cookie;},set cookie(v){expired.push(v);},title:'Tajiri',referrer:'https://www.facebook.com/test?secret=x',head:{appendChild:s=>scripts.push(s)},createElement:()=>({remove(){}}),addEventListener:(n,fn)=>{docListeners[n]=fn;}};
  attachAttribution(window,document,location);
  runInNewContext(readFileSync(new URL('../public/ga4.js',import.meta.url),'utf8'),{window,location,document,URL,URLSearchParams});
  return {window,location,scripts,expired,events:()=>Array.from(window.dataLayer||[],a=>Array.from(a)),change(value){cookie=value;listeners['tajiri:consent']();},load(){scripts.at(-1).onload();},click(href='/',id='cta'){docListeners.click({target:{closest:s=>s==='a[href]'?{href,id}:null}});}};
}
test('GA4: never loads without current analytics opt-in; marketing-only and stale choices denied',()=>{
  const h=gaHarness('/campanas/chakula/index.html');
  for(const cookie of ['', 'tajiri_consent_v3=all','tajiri_consent_v4=marketing','tajiri_consent_v4=essential','tajiri_consent_v4=all; tajiri_consent_v4=essential']){h.change(cookie);h.click();assert.equal(h.scripts.length,0);assert.equal(h.events().length,0);}
  h.change('tajiri_consent_v4=analytics');assert.equal(h.scripts.length,1);assert.equal(h.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id=G-K494XRHM5Q');h.load();
  const config=h.events().find(a=>a[0]==='config');assert.equal(config[2].send_page_view,false);assert.equal(config[2].allow_google_signals,false);assert.equal(config[2].allow_ad_personalization_signals,false);
  const view=h.events().find(a=>a[1]==='page_view');assert.equal(view[2].page_location,'https://www.productostajiri.com/campanas/chakula?utm_source=meta&utm_campaign=chakula');assert.equal(view[2].page_referrer,'https://www.facebook.com/');
  h.window.tajiriGATrack(h.location.pathname);assert.equal(h.events().filter(a=>a[1]==='page_view').length,1);h.click();assert.equal(h.events().at(-1)[1],'chakula_conocer_mas');
  h.change('tajiri_consent_v4=essential; _ga=abc; _ga_K494XRHM5Q=xyz');assert.equal(h.window['ga-disable-G-K494XRHM5Q'],true);assert.equal(h.events().at(-1)[2].analytics_storage,'denied');assert.ok(h.expired.some(a=>a.startsWith('_ga=')));const count=h.events().length;h.click();assert.equal(h.events().length,count);
});
test('GA4: admin excluded, withdrawal during SDK load, subsequent SPA visits deduplicated',()=>{
  const h=gaHarness('/admin','tajiri_consent_v4=all');assert.equal(h.scripts.length,0);
  h.location.pathname='/';h.window.tajiriGATrack('/');assert.equal(h.scripts.length,1);
  h.change('tajiri_consent_v4=essential');h.load();assert.equal(h.events().filter(a=>a[0]==='config').length,0);
  h.change('tajiri_consent_v4=all');assert.equal(h.scripts.length,1);assert.equal(h.events().filter(a=>a[1]==='page_view').length,1);
  h.location.pathname='/productos';h.window.tajiriGATrack('/productos');h.window.tajiriGATrack('/productos');assert.equal(h.events().filter(a=>a[1]==='page_view').length,2);
  h.location.pathname='/admin';h.window.tajiriGATrack('/admin');assert.equal(h.window['ga-disable-G-K494XRHM5Q'],true);assert.equal(h.events().filter(a=>a[1]==='page_view').length,2);
});
test('GA4: all ten campaigns and Next tracker use shared consent-aware script; no GTM container',()=>{
  for(const folder of readdirSync(new URL('../public/campanas/',import.meta.url))){const html=readFileSync(new URL(`../public/campanas/${folder}/index.html`,import.meta.url),'utf8');assert.equal((html.match(/src="\/ga4\.js"/g)||[]).length,1);assert.doesNotMatch(html,/gtm\.js\?id=/);}
  const tracker=readFileSync(new URL('../src/components/analytics/Tracker.tsx',import.meta.url),'utf8');assert.match(tracker,/tajiriGATrack\?\.\(path\)/);assert.match(tracker,/src="\/ga4\.js"/);
});

function clarityHarness(path,cookie=''){
  const scripts=[],listeners={},docListeners={},expired=[];let reloads=0;
  const location={pathname:path,hostname:'www.productostajiri.com',protocol:'https:',reload(){reloads++;}};
  const window={addEventListener:(n,f)=>listeners[n]=f};
  const document={get cookie(){return cookie;},set cookie(v){expired.push(v);},createElement:()=>({remove(){}}),head:{appendChild:s=>scripts.push(s)},addEventListener:(n,f)=>docListeners[n]=f};
  runInNewContext(readFileSync(new URL('../public/clarity.js',import.meta.url),'utf8'),{window,document,location});
  return {window,location,scripts,expired,reloads:()=>reloads,commands:()=>Array.from(window.clarity?.q||[],a=>Array.from(a)),change(v){cookie=v;listeners['tajiri:consent']();},load(){scripts.at(-1).onload();}};
}
test('Clarity: only loads after v4 analytics consent; advertising storage denied',()=>{
  const h=clarityHarness('/campanas/chakula/index.html');
  for(const v of ['', 'tajiri_consent_v3=all','tajiri_consent_v4=essential','tajiri_consent_v4=marketing','tajiri_consent_v4=all; tajiri_consent_v4=essential']){h.change(v);assert.equal(h.scripts.length,0);}
  h.change('tajiri_consent_v4=analytics');assert.equal(h.scripts.length,1);assert.equal(h.scripts[0].src,'https://www.clarity.ms/tag/zowcfelo2a');assert.equal(h.commands()[0][0],'consentv2');assert.equal(h.commands()[0][1].ad_Storage,'denied');assert.equal(h.commands()[0][1].analytics_Storage,'granted');h.load();h.window.tajiriClarityTrack(h.location.pathname);assert.equal(h.scripts.length,1);
  h.change('tajiri_consent_v4=essential');assert.equal(h.commands().at(-2)[1].analytics_Storage,'denied');assert.equal(h.commands().at(-1)[0],'stop');assert.equal(h.reloads(),1);assert.ok(h.expired.some(s=>s.startsWith('_clck=')));assert.ok(h.expired.some(s=>s.startsWith('_clsk=')));
});
test('Clarity: admin and unknown routes excluded; stops on SPA private navigation and withdrawal during load',()=>{
  for(const path of ['/admin','/admin/a','/api/analytics','/desconocido'])assert.equal(clarityHarness(path,'tajiri_consent_v4=all').scripts.length,0);
  const h=clarityHarness('/','tajiri_consent_v4=all');assert.equal(h.scripts.length,1);h.location.pathname='/productos';h.window.tajiriClarityTrack('/productos');assert.equal(h.scripts.length,1);h.location.pathname='/admin';h.window.tajiriClarityTrack('/admin');assert.equal(h.reloads(),1);assert.equal(h.commands().at(-1)[0],'stop');
  const pending=clarityHarness('/','tajiri_consent_v4=all');pending.change('tajiri_consent_v4=marketing');pending.load();assert.equal(pending.commands().at(-1)[0],'stop');assert.ok(pending.reloads()>=1);
});
test('Clarity: shared script on ten campaigns, public tracker and private UI guard',()=>{
  const dirs=readdirSync(new URL('../public/campanas/',import.meta.url));assert.equal(dirs.length,10);
  for(const d of dirs){const html=readFileSync(new URL(`../public/campanas/${d}/index.html`,import.meta.url),'utf8');assert.equal((html.match(/src="\/clarity\.js"/g)||[]).length,1);}
  const tracker=readFileSync(new URL('../src/components/analytics/Tracker.tsx',import.meta.url),'utf8');assert.match(tracker,/tajiriClarityTrack\?\.\(path\)/);assert.match(tracker,/src="\/clarity\.js"/);
  const admin=readFileSync(new URL('../src/components/analytics/Dashboard.tsx',import.meta.url),'utf8');assert.match(admin,/tajiriClarityLoaded/);assert.match(admin,/data-clarity-mask="true"/);assert.match(admin,/safe\s*\?\s*\(?\s*<PrivateDashboard/);
});

function attachAttribution(window,document,location){
  const store=new Map();const w={addEventListener:()=>{}};
  const d={get cookie(){return document.cookie;},querySelectorAll:()=>[],addEventListener:()=>{},readyState:'complete'};
  runInNewContext(readFileSync(new URL('../public/attribution.js',import.meta.url),'utf8'),{window:w,document:d,location,URL,URLSearchParams,sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  window.tajiriAttribution=w.tajiriAttribution;
}
function attributionHarness(){
  let cookie='',now=1000000;const store=new Map(),listeners={},hrefs=[];
  const location={pathname:'/campanas/chakula/index.html',origin:'https://www.productostajiri.com',search:'?utm_source=meta&utm_medium=paid_social&utm_campaign=chakula&utm_content=ad_1&fbclid=secret&private=x'};
  const document={get cookie(){return cookie;},readyState:'complete',querySelectorAll:()=>[{setAttribute:(k,v)=>hrefs.push(v)}],addEventListener:()=>{}};
  const window={addEventListener:(n,f)=>listeners[n]=f};
  runInNewContext(readFileSync(new URL('../public/attribution.js',import.meta.url),'utf8'),{window,document,location,URL,URLSearchParams,Date:{now:()=>now},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  return {a:window.tajiriAttribution,location,store,hrefs,change(v){cookie=v;listeners['tajiri:consent']();},advance(ms){now+=ms;},event(href,id=''){return window.tajiriAttribution.event({target:{closest:()=>({href,id})}});}};
}
test('UTM: deny by default, preserve only allowed tags and only authorized purpose, clear on withdrawal',()=>{
  const h=attributionHarness();assert.equal(h.store.size,0);assert.equal(h.hrefs.at(-1),'/');
  h.change('tajiri_consent_v4=analytics');assert.equal(h.store.size,1);assert.equal(h.a.params('analytics').tj_campaign,'chakula');assert.equal(Object.keys(h.a.params('marketing')).length,0);assert.match(h.hrefs.at(-1),/utm_campaign=chakula/);assert.doesNotMatch(h.hrefs.at(-1),/secret|private/);
  h.location.pathname='/';h.location.search='';assert.equal(h.a.params('analytics').tj_content,'ad_1');
  h.change('tajiri_consent_v4=marketing');assert.equal(h.store.size,0);assert.equal(Object.keys(h.a.params('marketing')).length,0);
  h.change('tajiri_consent_v4=essential');assert.equal(Object.keys(h.a.params('analytics')).length,0);
});
test('UTM: reject malformed values and duplicate keys; expire after 30 minutes, replace on new tagged arrival',()=>{
  const h=attributionHarness();h.change('tajiri_consent_v4=all');h.location.pathname='/productos';h.location.search='?utm_source=other&utm_campaign=mail%40example.com&utm_medium=x&utm_medium=y';
  const tags=h.a.get('analytics');assert.equal(tags.utm_source,'other');assert.equal(Object.keys(tags).length,1);
  h.location.search='';h.advance(1800000);assert.equal(Object.keys(h.a.get('analytics')).length,0);
  h.location.pathname='/admin';h.location.search='?utm_source=private';assert.equal(Object.keys(h.a.get('analytics')).length,0);
});
test('UTM: classify exact CTA, known product and official WhatsApp; reject unrelated and private links',()=>{
  const h=attributionHarness();assert.equal(h.event('/','cta').kind,'cta');assert.equal(h.event('/','other'),null);assert.equal(h.event('https://elsewhere.test/','cta'),null);
  h.location.pathname='/';assert.equal(h.event('/campanas/chakula-cafe/index.html?desde=productos').product,'chakula-cafe');assert.equal(h.event('https://wa.me/573133761781').kind,'whatsapp');assert.equal(h.event('https://wa.me/111'),null);assert.equal(h.event('https://other.test/campanas/chakula-cafe'),null);h.location.pathname='/admin';assert.equal(h.event('https://wa.me/573133761781'),null);
});
test('GA4 and Meta: product and WhatsApp events carry campaign tags only for their authorized provider',()=>{
  const g=gaHarness('/','tajiri_consent_v4=analytics');g.load();g.click('https://wa.me/573133761781','');assert.equal(g.events().at(-1)[1],'whatsapp_click');assert.equal(g.events().at(-1)[2].tj_campaign,'chakula');g.click('/campanas/chakula-cafe/index.html','');assert.equal(g.events().at(-1)[1],'select_item');
  g.location.pathname='/campanas/chakula-cafe/index.html';g.location.search='';g.window.tajiriGATrack(g.location.pathname);assert.equal(g.events().at(-1)[1],'view_item');assert.equal(g.events().at(-1)[2].tj_source,'meta');
  const m=pixelHarness('/','tajiri_consent_v4=marketing');m.load();m.click('https://wa.me/573133761781','');assert.equal(m.events.at(-1)[2],'WhatsAppClick');assert.equal(m.events.at(-1)[3].tj_campaign,'chakula');m.click('/campanas/chakula-cafe/index.html','');assert.equal(m.events.at(-1)[2],'ProductClick');
  m.location.pathname='/campanas/chakula-cafe/index.html';m.location.search='';m.window.tajiriMetaTrack(m.location.pathname);assert.equal(m.events.at(-1)[2],'ViewContent');assert.equal(m.events.at(-1)[3].tj_source,'meta');
});
test('attribution shared on ten campaigns and Next root; legacy unconditional propagation removed',()=>{
  for(const d of readdirSync(new URL('../public/campanas/',import.meta.url))){const html=readFileSync(new URL(`../public/campanas/${d}/index.html`,import.meta.url),'utf8');assert.equal((html.match(/src="\/attribution\.js"/g)||[]).length,1);assert.ok(html.indexOf('src="/attribution.js"')<html.indexOf('src="/ga4.js"'));}
  const html=readFileSync(new URL('../public/campanas/chakula/index.html',import.meta.url),'utf8');assert.doesNotMatch(html,/out=new URLSearchParams/);assert.match(html,/data-tj-home/);
  assert.match(readFileSync(new URL('../src/app/layout.tsx',import.meta.url),'utf8'),/src="\/attribution\.js" strategy="beforeInteractive"/);
});
test('UTM: separate document uses existing per-tab storage after consent, no cross-purpose reuse',()=>{
  const store=new Map();const root='https://www.productostajiri.com';
  function boot(path,search,cookie){const window={addEventListener:()=>{}};const document={cookie,readyState:'complete',querySelectorAll:()=>[],addEventListener:()=>{}};const location={pathname:path,search,origin:root};runInNewContext(readFileSync(new URL('../public/attribution.js',import.meta.url),'utf8'),{window,document,location,URL,URLSearchParams,sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});return window.tajiriAttribution;}
  boot('/campanas/chakula/index.html','?utm_source=meta&utm_campaign=chakula','tajiri_consent_v4=analytics');
  const home=boot('/','', 'tajiri_consent_v4=analytics');assert.equal(home.params('analytics').tj_source,'meta');assert.equal(Object.keys(home.params('marketing')).length,0);
  const product=boot('/campanas/chakula-cafe/index.html','', 'tajiri_consent_v4=analytics');assert.equal(product.params('analytics').tj_campaign,'chakula');
  boot('/','', 'tajiri_consent_v4=essential');assert.equal(store.size,0);
});

test('performance: responsive assets exist, have valid widths and use content-addressed names', async()=>{
  const { createHash } = await import('node:crypto');
  const { statSync } = await import('node:fs');
  const publicDir = new URL('../public/',import.meta.url);
  const files = readdirSync(new URL('images/responsive/',publicDir));
  assert.ok(files.length>0);
  for(const file of files){
    const match=/^([a-f0-9]{20})-(\d+)\.webp$/.exec(file);
    assert.ok(match,file);
    const bytes=readFileSync(new URL('images/responsive/'+file,publicDir));
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,20),match[1]);
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(statSync(new URL('images/responsive/'+file,publicDir)).size>0);
  }
  const paths=[...readdirSync(new URL('../src/components/',import.meta.url),{recursive:true}).filter(p=>/\.(tsx|ts)$/.test(p)).map(p=>new URL('../src/components/'+p,import.meta.url)),new URL('../src/app/not-found.tsx',import.meta.url),...readdirSync(new URL('campanas/',publicDir)).map(p=>new URL('campanas/'+p+'/index.html',publicDir))];
  for(const path of paths)for(const [,asset,width] of readFileSync(path,'utf8').matchAll(/(\/images\/responsive\/[a-f0-9]{20}-(\d+)\.webp) \d+w/g)){
    assert.ok(files.includes(asset.split('/').pop()),asset);assert.ok(Number(width)>0);
  }
});

test('performance: preserve dynamic flavor image and priority on campaign covers',()=>{
  const root=new URL('../public/campanas/',import.meta.url);
  const leactiva=readFileSync(new URL('leactiva/index.html',root),'utf8');
  const flavor=leactiva.match(/<img[^>]+id="flavor-bottle"[^>]*>/)?.[0];
  assert.ok(flavor);assert.doesNotMatch(flavor,/srcset=/);
  const chakula=readFileSync(new URL('chakula/index.html',root),'utf8');
  const hero=chakula.match(/<img[^>]+fetchpriority="high"[^>]*>/g);
  assert.equal(hero?.length,2);for(const tag of hero){assert.match(tag,/srcset=/);assert.doesNotMatch(tag,/loading="lazy"/);}
});
