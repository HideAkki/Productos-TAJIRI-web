export type Day={day:string;views:number;entries:number};
export type Page={path:string;views:number;entries:number};
export type Summary={views:number;entries:number;today:string;days:Day[];pages:Page[]};
export type InstagramStatus={status:string;last_sync:string|null;last_attempt:string|null;last_renewal:string|null;expires_at:string|null;error_code:string|null;count:number};
export class SessionExpiredError extends Error {}
export function makeAnalyticsAPI(base:string,key:string){
  let token='';
  async function request(path:string,init:RequestInit={},auth=true){
    if(!base||!key)throw new Error('Faltan las variables de Supabase en .env.local.');
    const url=new URL(path,base);
    if(url.protocol!=='https:'||url.username||url.password||key.startsWith('sb_secret_'))throw new Error('Configuración pública de Supabase inválida.');
    if(auth&&!token)throw new SessionExpiredError('Inicia sesión nuevamente.');
    const r=await fetch(url,{...init,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:key,...(auth?{Authorization:`Bearer ${token}`}:{ }),'Content-Type':'application/json',...init.headers}});
    if(!r.ok){if((r.status===401||r.status===403)&&auth){token='';throw new SessionExpiredError('Tu sesión ha caducado. Inicia sesión nuevamente.');}throw new Error(!auth&&r.status===400?'Correo o contraseña incorrectos.':r.status===404?'Ejecuta supabase/analytics-setup.sql en Supabase.':`No se pudo consultar Supabase (HTTP ${r.status}). Verifica la sesión y los permisos.`);}
    return r;
  }
  return {
    async login(email:string,password:string){
      token='';const r=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false);const data=await r.json();
      if(typeof data.access_token!=='string')throw new Error('No se pudo iniciar sesión.');token=data.access_token;
      try{const check=await request('/rest/v1/tajiri_admins?select=user_id&limit=1');const admins=await check.json();if(!Array.isArray(admins)||!admins.some(a=>a&&typeof a.user_id==='string'&&a.user_id))throw new Error('Esta cuenta no está autorizada para consultar estadísticas.');}catch(e){token='';throw e;}
      return String(data.user?.email||email);
    },
    async summary(days:number):Promise<Summary>{if(![7,30,90].includes(days))throw new Error('Periodo inválido.');const r=await request('/rest/v1/rpc/tajiri_analytics_summary',{method:'POST',body:JSON.stringify({p_days:days})});const data=await r.json();if(!validSummary(data))throw new Error('Respuesta de estadísticas inválida.');return data;},
    async instagramStatus():Promise<InstagramStatus>{
      const r=await request('/rest/v1/rpc/tajiri_ig_status',{method:'POST',body:'{}'});
      const data=await r.json();
      if(!data||!['pending','ready','error','reauthorize'].includes(data.status)||!Number.isInteger(data.count)||data.count<0||data.count>24)throw new Error('Estado de Instagram no disponible.');
      return data;
    },
    async logout(){try{if(token)await request('/auth/v1/logout?scope=local',{method:'POST'});}finally{token='';}}
  };
}

function validSummary(value:unknown):value is Summary {
  if(!value||typeof value!=='object')return false;
  const s=value as Summary;
  const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
  const totals=(v:{views:number;entries:number})=>v&&count(v.views)&&count(v.entries)&&v.entries<=v.views;
  return totals(s)&&date(s.today)&&Array.isArray(s.days)&&s.days.length<=90&&s.days.every(d=>totals(d)&&date(d.day))&&Array.isArray(s.pages)&&s.pages.length<=100&&s.pages.every(p=>totals(p)&&typeof p.path==='string'&&p.path.startsWith('/')&&p.path.length<=120);
}
