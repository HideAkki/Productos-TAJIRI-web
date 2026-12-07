import type { Metadata } from 'next';
import { Suspense } from 'react';
import { io } from 'next/cache';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import Gallery from '@/components/gallery/Gallery';
import { getGalleryImages } from '@/components/gallery/gallery-data';

export const metadata: Metadata = {
  title: 'Galería | PRODUCTOS TAJIRI®',
  description: 'Nuestro universo en imágenes.',
};

async function GalleryContent() {
  // Suspend the dynamic read before entering the adapter’s error handler.
  await io();
  const { images, error } = await getGalleryImages();
  return <Gallery images={images} error={error} />;
}

function GalleryLoading() {
  return (
    <div className="gallery-page">
      <section className="section gallery-section" aria-labelledby="gallery-heading">
        <a className="text-link gallery-back" href="/">← Inicio</a>
        <div className="gallery-heading">
          <div>
            <p className="eyebrow"><span className="dot" /> GALERÍA / PRODUCTOS TAJIRI®</p>
            <h1 id="gallery-heading">Nuestra historia<br /><em>en imágenes.</em></h1>
          </div>
          <p>Una mirada a nuestro universo, nuestras raíces y los sabores que nos identifican.</p>
        </div>
        <p className="gallery-empty" role="status">Cargando fotografías…</p>
      </section>
    </div>
  );
}

export default function Page() {
  return (
    <>
      <a className="skip" href="#main">Saltar al contenido</a>
      <SiteHeader galleryPage />
      <main id="main">
        <Suspense fallback={<GalleryLoading />}>
          <GalleryContent />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
