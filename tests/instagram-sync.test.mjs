import {test} from 'node:test';
import assert from 'node:assert/strict';
import {syncInstagram,makeHandler} from '../supabase/functions/instagram-sync/index.ts';
import {getInstagramPosts} from '../src/components/blog/blog-data.ts';
const token='test-token-not-real-123456789';
const updated='test-token-new-not-real-123456';
const claim={lease:'test-lease',token,secret_id:'test-id',secret_updated_at:'2026-01-01',refresh:true};
const media={id:'1',caption:'Hola',media_type:'IMAGE',media_url:'https://cdn.example/a.jpg',permalink:'https://www.instagram.com/p/abc/'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status});
function mock(c=claim){const calls=[];return {calls,rpc:async(name,args)=>{calls.push([name,args]);return name==='tajiri_ig_claim'?c:null;}};}
test('worker: persist renewed token before media query and store snapshot',async()=>{
 const {rpc,calls}=mock();let n=0;
 const result=await syncInstagram(rpc,async(u,init)=>{n++;if(n===1){assert.equal(u.pathname,'/refresh_access_token');assert.equal(u.searchParams.get('grant_type'),'ig_refresh_token');return json({access_token:updated,expires_in:5184000});}assert.equal(calls.at(-1)[0],'tajiri_ig_renew');assert.equal(init.headers.Authorization,`Bearer ${updated}`);return json({data:[media]});},'me','v27.0');
 assert.equal(result.status,'ready');assert.equal(calls[1][1].p_token,updated);assert.equal(calls[2][1].p_posts[0].caption,'Hola');
});
test('worker: failed API leaves previous snapshot untouched',async()=>{
 const {rpc,calls}=mock({...claim,refresh:false});const result=await syncInstagram(rpc,async()=>json({error:{code:190}},401),'me','v27.0');assert.equal(result.status,'reauthorize');assert.equal(calls.at(-1)[1].p_posts,null);assert.equal(calls.at(-1)[1].p_error,'meta_190');
});
test('worker: failed renewal can still sync with original valid token',async()=>{
 const {rpc,calls}=mock();let n=0;const result=await syncInstagram(rpc,async(u,init)=>{if(++n===1)return json({error:{code:100}},400);assert.equal(init.headers.Authorization,`Bearer ${token}`);return json({data:[media]});},'me','v27.0');assert.equal(result.status,'error');assert.equal(calls.at(-1)[1].p_posts.length,1);
});
test('worker: busy or missing token skips without API request',async()=>{const {rpc}=mock(null);assert.equal((await syncInstagram(rpc,async()=>{throw Error('unexpected');},'me','v27.0')).status,'skipped');});
test('worker: reject requests without scoped secret before RPC',async()=>{const handler=makeHandler(n=>n==='TAJIRI_IG_CRON_SECRET'?'a'.repeat(64):undefined,async()=>{throw Error('unexpected');});assert.equal((await handler(new Request('https://test.example',{method:'POST'}))).status,403);assert.equal((await handler(new Request('https://test.example',{method:'GET'}))).status,405);});
test('blog: activated mode reads snapshot, never fixed token, reports stale',async()=>{const old=globalThis.fetch;process.env.INSTAGRAM_SYNC_ENABLED='true';process.env.SUPABASE_SECRET_KEY='sb_secret_test';process.env.NEXT_PUBLIC_SUPABASE_URL='https://test.supabase.co';try{globalThis.fetch=async(u,init)=>{assert.equal(u.pathname,'/rest/v1/rpc/tajiri_ig_feed');assert.equal(init.headers.apikey,'sb_secret_test');return json({posts:[{id:'1',caption:'Hola',type:'IMAGE',image:'https://cdn.example/a.jpg',permalink:media.permalink}],last_sync:new Date().toISOString(),status:'reauthorize'});};const r=await getInstagramPosts();assert.equal(r.status,'stale');assert.equal(r.posts.length,1);}finally{delete process.env.INSTAGRAM_SYNC_ENABLED;globalThis.fetch=old;}});
