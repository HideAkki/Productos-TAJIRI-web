"use client";
import { useState, useRef, useEffect } from "react";
const pages = [
  { title: "Portada", src: "/images/portafolio/pagina-01.webp", detail: "Portafolio de productos artesanales Tajiri." },
  { title: "Yogures artesanales", src: "/images/portafolio/pagina-02.webp", detail: "Yogurt griego Imara Asili Premium con leche de búfala. Presentaciones de 255 g en vaso de 9 onzas y 454 g en vaso de 16 onzas." },
  { title: "Bebidas premium", src: "/images/portafolio/pagina-03.webp", detail: "Chakula Premium Cacao y Chakula Premium Café. Dos extractos para preparar una bebida cremosa tipo malteada." },
  { title: "Suero costeño artesanal", src: "/images/portafolio/pagina-04.webp", detail: "Suero costeño Imara Asili Premium en presentaciones de 255 g y 454 g." },
  { title: "Topping artesanal", src: "/images/portafolio/pagina-05.webp", detail: "Su-Kukayo de arroz. Pega de arroz artesanal en presentación de 200 g." },
  { title: "LEACTIVA", src: "/images/portafolio/pagina-06.webp", detail: "Agua botánica en cuatro sabores: hierbabuena, manzanilla, limonaria y orégano." },
  { title: "Conversemos", src: "/images/portafolio/pagina-07.webp", detail: "Calle 104 #23-21, barrio Provenza." },
];

export default function Portfolio(){
 const [index,setIndex]=useState(0); const zoom=useRef<HTMLDialogElement>(null); const touch=useRef<number|null>(null); const page=pages[index];
 const go=(i:number)=>setIndex(Math.max(0,Math.min(pages.length-1,i)));
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(zoom.current?.open||e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName||""))return;if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();setIndex(i=>Math.max(0,Math.min(pages.length-1,i+(e.key==="ArrowRight"?1:-1))));}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[]);
 return <div className="portfolio-page"><section className="section portfolio-section"><a className="text-link" href="/">← Inicio</a><div className="portfolio-heading"><div><p className="eyebrow"><span className="dot"/> PRODUCTOS TAJIRI® / PORTAFOLIO</p><h1>Portafolio<br/><em>de productos.</em></h1></div><p>Recorre nuestro portafolio de productos artesanales, página a página.</p></div><div className="portfolio-reader"><nav className="portfolio-index" aria-label="Páginas del portafolio"><p>CONTENIDO / 07 LÁMINAS</p>{pages.map((p,i)=><button className="portfolio-tab" key={p.src} aria-pressed={i===index} onClick={()=>go(i)}><span>{String(i+1).padStart(2,"0")}</span><span>{p.title}</span></button>)}</nav><div className="portfolio-stage"><button className="portfolio-sheet" aria-label={`Ampliar ${page.title}`} onClick={()=>zoom.current?.showModal()} onTouchStart={e=>{touch.current=e.touches[0].clientX}} onTouchEnd={e=>{if(touch.current!==null){const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>55){go(index+(d<0?1:-1));e.preventDefault();}touch.current=null;}}}><img key={page.src} src={page.src} alt={page.title+" — lámina original del portafolio"} width={689} height={969}/></button><div className="portfolio-toolbar"><button disabled={index===0} onClick={()=>go(index-1)}>← Anterior</button><span className="portfolio-counter" aria-live="polite">{String(index+1).padStart(2,"0")} / 07</span><button disabled={index===pages.length-1} onClick={()=>go(index+1)}>Siguiente →</button></div><section className="portfolio-transcript" aria-labelledby="sheet-title">
  <h2 id="sheet-title">{page.title}</h2>
  <p>{page.detail}</p>
  {page.title === "Conversemos" && <p><a href="tel:+573133761781">313 376 1781</a> · <a href="#contacto">Contacto y redes sociales</a></p>}
</section><p className="portfolio-hint">Pulsa la lámina para ampliarla · Usa las flechas para recorrer el portafolio.</p></div></div><dialog className="portfolio-zoom" aria-labelledby="zoom-title" ref={zoom}><div className="portfolio-zoom-bar"><span id="zoom-title">{page.title}</span><button className="portfolio-zoom-close" onClick={()=>zoom.current?.close()}>Cerrar ×</button></div>{/* Only displayed when the dialog opens. */}<img className="portfolio-zoom-image" src={page.src} alt={page.title} loading="lazy" decoding="async"/></dialog></section></div>;
}
