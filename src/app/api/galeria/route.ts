import { getGalleryImages } from '@/components/gallery/gallery-data';

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = query.get('id');
  const date = query.get('date');
  if (!id || id.length > 256 || (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return Response.json({error: 'Cursor de galería inválido.'}, {status: 400});
  }
  const page = await getGalleryImages({id, date});
  return Response.json(page, {
    status: page.error ? 503 : 200,
    headers: {'Cache-Control': 'no-store'},
  });
}
