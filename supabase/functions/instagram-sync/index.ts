// Server-only Edge Function; no secrets or upstream responses in logs.
type Claim = {lease:string;token:string;secret_id:string;secret_updated_at:string;refresh:boolean};
type RPC = (name:string,args?:Record<string,unknown>)=>Promise<unknown>;
class InstagramError extends Error { code:string; reauth:boolean; constructor(code:string,reauth=false){super(code);this.code=code;this.reauth=reauth;} }
export async function syncInstagram(rpc:RPC, request:typeof fetch, user:string, version:string){
 if(!/^(me|\d+)$/.test(user)||!/^v\d+\.\d+$/.test(version))throw new Error('invalid_config');
 const claim=await rpc('tajiri_ig_claim') as Claim|null;
 if(!claim)return {status:'skipped'};
 let token=claim.token, renewalError:InstagramError|null=null;
 async function meta(url:URL, headers:Record<string,string>={}){
   const r=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
   const body=await r.json();
   if(!r.ok||body.error)throw new InstagramError('meta_'+(Number.isInteger(body.error?.code)?body.error.code:r.status),body.error?.code===190||r.status===401);
   return body;
 }
 try{
   if(claim.refresh){
     try{
       const u=new URL('https://graph.instagram.com/refresh_access_token');
       u.searchParams.set('grant_type','ig_refresh_token');u.searchParams.set('access_token',token);
       const result=await meta(u);
       if(typeof result.access_token!=='string'||result.access_token.length<20||result.access_token.length>4096||!Number.isInteger(result.expires_in)||result.expires_in<1||result.expires_in>7776000)throw new InstagramError('invalid_refresh_response');
       // Persist the returned credential before using it or fetching media.
       await rpc('tajiri_ig_renew',{p_lease:claim.lease,p_secret_id:claim.secret_id,p_secret_updated_at:claim.secret_updated_at,p_token:result.access_token,p_expires:result.expires_in});
       token=result.access_token;
     }catch(e){renewalError=e instanceof InstagramError?e:new InstagramError('renewal_failed');}
   }
   const u=new URL(`https://graph.instagram.com/${version}/${user}/media`);
   u.searchParams.set('fields','id,caption,media_type,media_url,thumbnail_url,permalink,timestamp');u.searchParams.set('limit','24');
   const body=await meta(u,{Authorization:`Bearer ${token}`,Accept:'application/json'});
   if(!Array.isArray(body.data))throw new InstagramError('invalid_feed');
   const posts=body.data.slice(0,24).flatMap((row:Record<string,unknown>|null)=>{
     if(!row||typeof row.id!=='string'||typeof row.permalink!=='string'||!/^https:\/\/(?:www\.)?instagram\.com\//i.test(row.permalink))return [];
     const image=row.media_type==='VIDEO'?row.thumbnail_url:row.media_url;
     return [{id:row.id.slice(0,128),caption:typeof row.caption==='string'?row.caption.slice(0,5000):'',type:typeof row.media_type==='string'?row.media_type.slice(0,32):'IMAGE',image:typeof image==='string'&&/^https:\/\//i.test(image)?image.slice(0,4096):'',permalink:row.permalink.slice(0,2048),timestamp:typeof row.timestamp==='string'?row.timestamp.slice(0,64):undefined}];
   });
   if(body.data.length&&!posts.length)throw new InstagramError('invalid_media');
   await rpc('tajiri_ig_finish',{p_lease:claim.lease,p_posts:posts,p_status:renewalError?'error':'ready',p_error:renewalError?.code??null});
   return {status:renewalError?'error':'ready',count:posts.length};
 }catch(e){const error=e instanceof InstagramError?e:new InstagramError('sync_failed');await rpc('tajiri_ig_finish',{p_lease:claim.lease,p_posts:null,p_status:error.reauth?'reauthorize':'error',p_error:error.code});return {status:error.reauth?'reauthorize':'error'};}
}
function equalSecret(a:string,b:string){if(a.length!==b.length||!a.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export function makeHandler(env:(name:string)=>string|undefined, request:typeof fetch=fetch){
 return async (req:Request)=>{
   if(req.method!=='POST')return new Response(null,{status:405});
   const secret=env('TAJIRI_IG_CRON_SECRET')||'';
   if(secret.length<32||!equalSecret(req.headers.get('x-tajiri-cron')||'',secret))return new Response(null,{status:403});
   try{
     const base=env('SUPABASE_URL')||'', key=env('TAJIRI_SUPABASE_SECRET_KEY')||'';
     if(!key.startsWith('sb_secret_')||new URL(base).protocol!=='https:')throw new Error('config');
     const rpc:RPC=async(name,args={})=>{const r=await request(new URL('/rest/v1/rpc/'+name,base),{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error('rpc_failed');return r.status===204?null:await r.json();};
     const result=await syncInstagram(rpc,request,env('INSTAGRAM_USER_ID')||'me',env('INSTAGRAM_API_VERSION')||'v27.0');
     return Response.json(result,{status:result.status==='error'||result.status==='reauthorize'?502:200});
   }catch{return Response.json({status:'error'},{status:503});}
 };
}
// Supabase hosted Edge runtime accepts a default export fetch handler.
declare const Deno:{env:{get(name:string):string|undefined}};
const worker = {fetch:(req:Request)=>makeHandler(name=>Deno.env.get(name))(req)};
export default worker;
