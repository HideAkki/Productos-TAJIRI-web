const paths = new Set(['/', '/productos', '/nuestra-historia', '/galeria', '/portafolio', '/blog', ...['chakula','chakula-cacao','chakula-cafe','imara-asili','leactiva','masa-arepas','sara-dulce','su-kukayo','yogurt-griego','yogurt-griego-bebible'].map(slug => `/campanas/${slug}`)]);
const MAX_BYTES = 512;
// A conservative per-process ceiling. Not a distributed rate limiter or bot detector.
let minute = 0;
let accepted = 0;
let inFlight = 0;
const MAX_IN_FLIGHT = 12;
const BODY_TIMEOUT = 3000;
function reply(status: number) {
  return new Response(null, {status, headers: {'Cache-Control': 'no-store', ...(status === 429 ? {'Retry-After': '60'} : {})}});
}
async function readSmallBody(request: Request): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, raw = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {timer = setTimeout(() => reject(new Error('body timeout')), BODY_TIMEOUT);});
  try {
    while (true) {
      const {done, value} = await Promise.race([reader.read(), deadline]);
      if (done) return raw + decoder.decode();
      size += value.byteLength;
      if (size > MAX_BYTES) {void reader.cancel().catch(() => {}); return null;}
      raw += decoder.decode(value, {stream: true});
    }
  } catch (error) {void reader.cancel().catch(() => {}); throw error;}
  finally {clearTimeout(timer); reader.releaseLock();}
}
export async function POST(request: Request) {
  if (process.env.TAJIRI_ANALYTICS_ENABLED === 'false') return reply(204);
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  const requestUrl = new URL(request.url);
  const allowed = new Set([requestUrl.origin, 'https://www.productostajiri.com', 'https://productostajiri.com']);
  const isLoopback = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
  try {
    if (origin) {
      const originUrl = new URL(origin);
      if (isLoopback(requestUrl.hostname) && isLoopback(originUrl.hostname) && ['http:', 'https:'].includes(originUrl.protocol)) {
        allowed.add(originUrl.origin);
      }
    }
  } catch {}
  if (process.env.TAJIRI_SITE_ORIGIN) {
    try {allowed.add(new URL(process.env.TAJIRI_SITE_ORIGIN).origin);} catch {return reply(503);}
  }
  // No cross-origin browser writes. Non-browser clients can forge these headers.
  if (!origin || !allowed.has(origin) || (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none')) return reply(403);
  const consent = (request.headers.get('cookie') || '').split(';').map(v => v.trim()).filter(v => v.startsWith('tajiri_consent_v4='));
  if (consent.length !== 1 || !['tajiri_consent_v4=analytics','tajiri_consent_v4=all'].includes(consent[0])) return reply(204);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
  const length = request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) return reply(413);
  let data: unknown;
  try {
    const raw = await readSmallBody(request);
    if (raw === null) return reply(413);
    data = JSON.parse(raw);
  } catch {return reply(400);}
  if (!data || typeof data !== 'object' || Array.isArray(data) || !('path' in data) || !('entry' in data) || Object.keys(data).length !== 2 || typeof data.path !== 'string' || !paths.has(data.path) || typeof data.entry !== 'boolean') return reply(400);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  // Never fall back to the publishable key; SQL restricts this RPC to service_role.
  if (!base || !key?.startsWith('sb_secret_')) return reply(503);
  const currentMinute = Math.floor(Date.now() / 60000);
  if (currentMinute !== minute) {minute = currentMinute; accepted = 0;}
  if (accepted >= 180 || inFlight >= MAX_IN_FLIGHT) return reply(429);
  accepted++;
  inFlight++;
  try {
    const endpoint = new URL('/rest/v1/rpc/tajiri_record_view', base);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) return reply(503);
    const result = await fetch(endpoint, {method:'POST', headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_path:data.path,p_entry:data.entry}),cache:'no-store',signal:AbortSignal.timeout(8000),redirect:'error'});
    if (!result.ok) {console.warn('Tajiri analytics: registro no disponible',result.status);return reply(503);}
    return reply(204);
  } catch {return reply(503);}
  finally {inFlight--;}
}
