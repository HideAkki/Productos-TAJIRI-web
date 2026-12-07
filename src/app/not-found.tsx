import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import './not-found.css';

export default function NotFound() {
  return (
    <>
      <a className="skip" href="#main">Saltar al contenido</a>
      <SiteHeader />
      <main id="main" className="tj-not-found">
        <div className="tj-404-inner">
          <div className="tj-404-copy">
            <p className="eyebrow tj-404-kicker"><span className="dot" aria-hidden="true" /> Página no encontrada</p>
            <div className="tj-404-number" aria-hidden="true">404<span>.</span></div>
            <h1>Ups… esta página se perdió <em>en el camino.</em></h1>
            <p className="tj-404-description">Parece que esta receta no está en el menú por ahora, pero Nala puede ayudarte a volver al lugar correcto.</p>
          </div>
          <figure className="tj-404-art">
            <div className="tj-404-disc" aria-hidden="true" />
            <svg className="tj-404-trail" viewBox="0 0 500 420" fill="none" aria-hidden="true"><path d="M35 348C-10 276 85 269 75 206S44 65 139 44M386 43c103 15 103 105 59 144s-1 101 25 115" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 8" strokeLinecap="round"/><path d="m455 301 17 4-3-16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <img src="/images/brand/nala-404.webp" srcSet="/images/responsive/54e48df2d8a586949d7e-320.webp 320w, /images/responsive/be64cd40ecc402597009-480.webp 480w, /images/responsive/f59a693e239d6787e110-800.webp 800w, /images/brand/nala-404.webp 1131w" sizes="(max-width: 650px) 90vw, 560px" alt="Nala, personaje de Tajiri, mira un mapa con expresión de confusión." width="1131" height="1391"  decoding="async"/>
            <figcaption>Pero sí puedo mostrarte algo delicioso.</figcaption>
          </figure>
          <div className="tj-404-actions">
            <div className="tj-404-buttons">
              <a href="/" className="button primary">Ir al inicio <span aria-hidden="true">↗</span></a>
              <a href="/productos" className="button tj-404-secondary">Ver productos <span aria-hidden="true">→</span></a>
            </div>
            <nav className="tj-404-links" aria-label="Otros destinos"><a href="/nuestra-historia">Nuestra historia</a><a href="/portafolio">Portafolio</a><a href="/blog">Blog</a><a href="/galeria">Galería</a></nav>
          </div>
        </div>
        <div className="tj-404-bottom"><span>PRODUCTOS TAJIRI®</span><span>Recrear la tradición, sin traicionarla.</span><span aria-hidden="true">✳</span></div>
      </main>
      <SiteFooter />
    </>
  );
}
