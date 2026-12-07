export type InstagramPost = { id: string; caption: string; type: string; image: string; permalink: string; timestamp?: string };
export type BlogResult = { posts: InstagramPost[]; status: 'ready' | 'unconfigured' | 'error' | 'stale' };
type Media = { id?: string; caption?: string; media_type?: string; media_url?: string; thumbnail_url?: string; permalink?: string; timestamp?: string };

// Instagram Login API. Never send this access token to the browser.
export async function getInstagramPosts(): Promise<BlogResult> {
  if (process.env.INSTAGRAM_SYNC_ENABLED === 'true') return getSyncedPosts();
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return { posts: [], status: 'unconfigured' };
  try {
    const user = process.env.INSTAGRAM_USER_ID || 'me';
    const version = process.env.INSTAGRAM_API_VERSION || 'v27.0';
    if (!/^(me|\d+)$/.test(user) || !/^v\d+\.\d+$/.test(version)) return { posts: [], status: 'error' };
    const endpoint = new URL(`https://graph.instagram.com/${version}/${user}/media`);
    endpoint.searchParams.set('fields', 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp');
    endpoint.searchParams.set('limit', '24');
    const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!res.ok) return { posts: [], status: 'error' };
    const body = await res.json() as { data?: Media[] };
    if (!Array.isArray(body.data)) return { posts: [], status: 'error' };
    const posts = body.data.flatMap((row): InstagramPost[] => {
      if (!row || typeof row.id !== 'string' || typeof row.permalink !== 'string' || !/^https:\/\/(?:www\.)?instagram\.com\//i.test(row.permalink)) return [];
      const image = row.media_type === 'VIDEO' ? row.thumbnail_url : row.media_url;
      return [{ id: row.id, caption: typeof row.caption === 'string' ? row.caption : '', type: typeof row.media_type === 'string' ? row.media_type : 'IMAGE', image: typeof image === 'string' && /^https:\/\//i.test(image) ? image : '', permalink: row.permalink, timestamp: typeof row.timestamp === 'string' ? row.timestamp : undefined }];
    });
    return { posts, status: 'ready' };
  } catch { return { posts: [], status: 'error' }; }
}

// After activation, never use an outdated environment token as fallback.
async function getSyncedPosts(): Promise<BlogResult> {
  try {
    const key=process.env.SUPABASE_SECRET_KEY;
    if(!key?.startsWith('sb_secret_')) return {posts:[],status:'unconfigured'};
    const url=new URL('/rest/v1/rpc/tajiri_ig_feed',process.env.NEXT_PUBLIC_SUPABASE_URL);
    if(url.protocol!=='https:'||url.username||url.password) return {posts:[],status:'error'};
    const res=await fetch(url,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!res.ok) return {posts:[],status:'error'};
    const data=await res.json();
    if(!data||!Array.isArray(data.posts)||!data.last_sync) return {posts:[],status:'unconfigured'};
    const posts:InstagramPost[]=data.posts.slice(0,24).filter((p:InstagramPost)=>p&&typeof p.id==='string'&&typeof p.caption==='string'&&typeof p.type==='string'&&typeof p.image==='string'&&typeof p.permalink==='string'&&/^https:\/\/(?:www\.)?instagram\.com\//i.test(p.permalink)).map((p:InstagramPost)=>({...p,image:/^https:\/\//i.test(p.image)?p.image:''}));
    const stale=data.status!=='ready'||!Number.isFinite(Date.parse(data.last_sync))||Date.now()-Date.parse(data.last_sync)>3*3600000;
    return {posts,status:stale?'stale':'ready'};
  } catch {return {posts:[],status:'error'};}
}
