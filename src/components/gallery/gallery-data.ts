/** Read-only adapter for the existing public.gallery table. */
export type GalleryImage = {
  id: string;
  url: string;
  thumbnail: string;
  title: string;
  description: string;
  date?: string;
  width?: number;
  height?: number;
  illustrative?: boolean;
};
type GalleryRow = {id: number | string; title: string | null; description: string | null; date: string | null; image_url: string | null};
export type GalleryResult = {images: GalleryImage[]; error?: string};

/** Only transform ordinary public Cloudinary upload URLs, preserving other URLs. */
export function thumbnailFor(url: string): string {
  return url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, '$1f_auto,q_auto,c_limit,w_640/');
}

export async function getGalleryImages(): Promise<GalleryResult> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return {images: [], error: 'La conexión con la galería aún no está configurada.'};
  try {
    const origin = new URL(base);
    if (origin.protocol !== 'https:' || origin.username || origin.password || key.startsWith('sb_secret_')) throw new Error('Configuración pública inválida');
    const images: GalleryImage[] = [];
    let offset = 0;
    const pageSize = 100;
    const deadline = performance.now() + 20000;
    while (true) {
      const remaining = deadline - performance.now();
      if (remaining <= 0 || offset >= 10000) throw new Error('Límite de lectura de galería alcanzado');
      const endpoint = new URL('/rest/v1/gallery', base);
      endpoint.search = new URLSearchParams({select: 'id,title,description,date,image_url', order: 'date.desc.nullslast,id.desc', limit: String(pageSize), offset: String(offset)}).toString();
      const response = await fetch(endpoint, {headers: {apikey: key, Accept: 'application/json', 'Accept-Profile': 'public'}, cache: 'no-store', signal: AbortSignal.timeout(Math.min(15000, remaining)), redirect: 'error'});
      if (!response.ok) throw new Error(`Supabase: HTTP ${response.status}`);
      const rows: GalleryRow[] = await response.json();
      if (!Array.isArray(rows)) throw new Error('Respuesta inesperada');
      if (!rows.length) break;
      for (const row of rows) {
        if (!row || typeof row.image_url !== 'string' || !/^https:\/\//i.test(row.image_url)) continue;
        images.push({id: String(row.id), url: row.image_url, thumbnail: thumbnailFor(row.image_url), title: typeof row.title === 'string' ? row.title.trim() || 'Fotografía' : 'Fotografía', description: typeof row.description === 'string' ? row.description.trim() : '', date: typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(Date.parse(row.date)) ? row.date : undefined});
      }
      offset += rows.length;
    }
    return {images};
  } catch {
    console.error('Gallery read failed');
    return {images: [], error: 'No pudimos cargar las fotografías. Inténtalo de nuevo.'};
  }
}
