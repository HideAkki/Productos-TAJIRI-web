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
export type GalleryCursor = { id: string; date: string | null };
export type GalleryResult = { images: GalleryImage[]; next: GalleryCursor | null; error?: string };
const pageSize = 12;

/** Only transform ordinary public Cloudinary upload URLs, preserving other URLs. */
export function thumbnailFor(url: string): string {
  return url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, '$1f_auto,q_auto,c_limit,w_640/');
}

export async function getGalleryImages(after?: GalleryCursor): Promise<GalleryResult> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return {images: [], next: null, error: 'La conexión con la galería aún no está configurada.'};
  try {
    const endpoint = new URL('/rest/v1/gallery', base);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || key.startsWith('sb_secret_')) throw new Error('Configuración pública inválida');
    const query = endpoint.searchParams;
    query.set('select', 'id,title,description,date,image_url');
    query.set('order', 'date.desc.nullslast,id.desc');
    query.set('image_url', 'ilike.https://*');
    query.set('limit', String(pageSize + 1));
    if (after) {
      // Quote text IDs for PostgREST's filter grammar (also works for numeric IDs).
      const id = JSON.stringify(after.id);
      if (after.date === null) {
        query.set('date', 'is.null');
        query.set('id', 'lt.' + after.id);
      } else {
        query.set('or', `(date.lt.${after.date},and(date.eq.${after.date},id.lt.${id}),date.is.null)`);
      }
    }
    const response = await fetch(endpoint, {
      headers: {apikey: key, Accept: 'application/json', 'Accept-Profile': 'public'},
      cache: 'no-store', signal: AbortSignal.timeout(15000), redirect: 'error',
    });
    if (!response.ok) throw new Error('Error de lectura');
    const rows: GalleryRow[] = await response.json();
    if (!Array.isArray(rows)) throw new Error('Respuesta inesperada');
    const images: GalleryImage[] = [];
    for (const row of rows.slice(0, pageSize)) {
      if (!row || typeof row.image_url !== 'string' || !/^https:\/\//i.test(row.image_url)) continue;
      images.push({
        id: String(row.id), url: row.image_url, thumbnail: thumbnailFor(row.image_url),
        title: row.title?.trim() || 'Fotografía', description: row.description?.trim() || '',
        date: row.date && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(Date.parse(row.date)) ? row.date : undefined,
      });
    }
    const last = rows[pageSize - 1];
    const next = rows.length > pageSize ? { id: String(last.id), date: last.date ?? null } : null;
    return {images, next};
  } catch {
    console.error('Gallery read failed');
    return {images: [], next: null, error: 'No pudimos cargar las fotografías. Inténtalo de nuevo.'};
  }
}
