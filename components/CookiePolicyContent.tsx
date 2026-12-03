'use client';
import SectionTitle from '@/components/SectionTitle';
import { TRACKING_CONSENT_KEY, TRACKING_PREFERENCES_RESET_EVENT } from '@/lib/cookie-consent';

export default function CookiePolicyContent() {
  const reset = () => {
    try { window.localStorage.removeItem(TRACKING_CONSENT_KEY); } catch { /* Sin acceso al almacenamiento. */ }
    window.dispatchEvent(new Event(TRACKING_PREFERENCES_RESET_EVENT));
  };
  return <main className="mx-auto max-w-5xl px-6 py-16">
    <SectionTitle as="h1" title="Cookies y almacenamiento local" />
    <div className="mt-10 space-y-8 rounded-3xl bg-white p-8 leading-8">
      <section><h2 className="text-2xl font-semibold">Qué guarda este sitio</h2><p>Con tu aceptación, cargamos Meta Pixel, una herramienta de Meta Platforms, Inc. que registra visitas para medir y mejorar campañas publicitarias. Meta puede recibir información del navegador, del dispositivo y de las páginas visitadas, y utilizar cookies u otras tecnologías. La preferencia del aviso se guarda en el almacenamiento local de este navegador bajo la clave <code>{TRACKING_CONSENT_KEY}</code> con el valor <code>accepted</code> o <code>rejected</code>; no contiene tu nombre ni correo.</p></section>
      <section><h2 className="text-2xl font-semibold">Duración y elección</h2><p>Meta Pixel solo se carga si aceptas. Si rechazas, no se activa. La preferencia permanece en este navegador hasta que la elimines o la cambies. Si el navegador bloquea el almacenamiento, tu elección se aplica durante la visita actual; al volver a navegar se te volverá a preguntar.</p></section>
      <section><h2 className="text-2xl font-semibold">Cómo eliminar la preferencia</h2><p>Puedes borrar los datos del sitio desde tu navegador o usar este botón. Borrar únicamente las cookies no siempre elimina el almacenamiento local.</p><button type="button" onClick={reset} className="mt-4 rounded-full bg-[#8f1111] px-6 py-3 text-white">Restablecer mi preferencia</button></section>
      <section><h2 className="text-2xl font-semibold">Servicios externos</h2><p>Además de Meta Pixel cuando lo autorizas, las imágenes pueden cargarse desde Cloudinary y los servidores de Instagram. Al seguir enlaces a redes sociales se aplican sus propias políticas. Para consultas: <a href="mailto:isusedia@gmail.com" className="underline">isusedia@gmail.com</a>.</p></section>
    </div>
  </main>;
}
