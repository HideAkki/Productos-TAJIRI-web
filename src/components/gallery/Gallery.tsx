"use client";
import { useEffect, useRef, useState } from 'react';
import type { GalleryResult } from './gallery-data';

export default function Gallery({initialPage}: {initialPage: GalleryResult}) {
  const [{images, next, error}, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const pending = useRef(false);
  const [index,setIndex] = useState<number|null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{x:number;y:number}|null>(null);
  const opener = useRef<HTMLButtonElement|null>(null);
  const active = index===null ? null : images[index];
  useEffect(()=>{if(index!==null && dialog.current && !dialog.current.open) dialog.current.showModal();},[index]);
  async function loadMore(advanceFrom?: number) {
    if (!next || pending.current) return;
    pending.current = true;
    setLoading(true);
    setLoadError('');
    try {
      const query = new URLSearchParams({id: next.id});
      if (next.date) query.set('date', next.date);
      const response = await fetch('/api/galeria?' + query);
      if (!response.ok) throw new Error();
      const page: GalleryResult = await response.json();
      const existing = new Set(images.map(image => image.id));
      const added = page.images.filter(image => !existing.has(image.id));
      setPage({images: [...images, ...added], next: page.next});
      if (advanceFrom !== undefined && added.length) {
        setIndex(current => current === advanceFrom ? current + 1 : current);
      }
    } catch {
      setLoadError('No pudimos cargar más fotos. Vuelve a intentarlo.');
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }
  function move(delta: number) {
    if (index === null) return;
    if (delta > 0 && index === images.length - 1 && next) {
      void loadMore(index);
      return;
    }
    setIndex(Math.max(0, Math.min(images.length - 1, index + delta)));
  }
  function close(){dialog.current?.close();}
  function onClose(){setIndex(null);opener.current?.focus({preventScroll:true});}
  return <div className="gallery-page">
    <section className="section gallery-section" aria-labelledby="gallery-heading">
      <a className="text-link gallery-back" href="/">← Inicio</a>
      <div className="gallery-heading"><div><p className="eyebrow"><span className="dot"/> GALERÍA / PRODUCTOS TAJIRI®</p><h1 id="gallery-heading">Nuestra historia<br/><em>en imágenes.</em></h1></div><p>Una mirada a nuestro universo, nuestras raíces y los sabores que nos identifican.</p></div>
      
      {error ? <div className="gallery-empty" role="alert"><p>{error}</p><a className="text-link" href="/galeria">Volver a intentar ↗</a></div> : images.length===0 ? <p className="gallery-empty">Todavía no hay fotografías disponibles.</p> : <div className="gallery-masonry" aria-label="Fotografías de Tajiri">{images.map((image,i)=><button className="gallery-tile" key={image.id} type="button" aria-label={`Ver fotografía: ${image.title}`} onClick={e=>{opener.current=e.currentTarget;setIndex(i);}}><img src={image.thumbnail || image.url} alt={image.title} width={image.width} height={image.height} loading={i<4?'eager':'lazy'} decoding="async"/><span className="gallery-expand" aria-hidden="true">↗</span></button>)}</div>}
      {index === null && loadError && <p role="alert">{loadError}</p>}
      {next && <div className="gallery-more"><button className="gallery-load" type="button" disabled={loading} onClick={()=>void loadMore()}>{loading ? "Cargando…" : "Cargar más fotografías ↓"}</button></div>}
    </section>
    <dialog className="gallery-dialog" ref={dialog} aria-labelledby="gallery-photo-title" onClose={onClose} onClick={e=>{if(e.target===e.currentTarget)close();}} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}}}>
      {active && <div className="gallery-reader"><div className="gallery-reader-top"><span>TAJIRI® / GALERÍA</span><button type="button" className="gallery-close" aria-label="Cerrar fotografía" onClick={close}>×</button></div><div className="gallery-reader-grid"><div className="gallery-photo-stage" onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchEnd={e=>{const start=touch.current;touch.current=null;if(!start)return;const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)move(dx<0?1:-1);}}><img key={active.id} src={active.url} alt={active.title}/></div><div className="gallery-reader-copy" aria-live="polite"><span className="gallery-reader-kicker">ARCHIVO VISUAL</span><h2 id="gallery-photo-title">{active.title}</h2>{active.date && <time className="gallery-date" dateTime={active.date}>{new Intl.DateTimeFormat("es-CO", {dateStyle:"long",timeZone:"UTC"}).format(new Date(active.date+"T00:00:00Z"))}</time>}{active.description && <p>{active.description}</p>}{active.illustrative && <small>Imagen ilustrativa de campaña</small>}</div></div>{loadError && <p role="alert">{loadError}</p>}<div className="gallery-reader-bottom"><button type="button" aria-label="Fotografía anterior" disabled={index===0} onClick={()=>move(-1)}>←</button><span>{String((index??0)+1).padStart(2,'0')} / {String(images.length).padStart(2,'0')}{next ? '+' : ''}</span><button type="button" aria-label="Fotografía siguiente" disabled={index===images.length-1 && (!next || loading)} onClick={()=>move(1)}>→</button></div></div>}
    </dialog>
  </div>;
}
