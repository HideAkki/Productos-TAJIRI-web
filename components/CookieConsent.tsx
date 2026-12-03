'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TRACKING_CONSENT_EVENT,
  TRACKING_CONSENT_KEY,
  TRACKING_PREFERENCES_RESET_EVENT,
  type TrackingConsent,
} from '@/lib/cookie-consent';

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const check = () => {
      try {
        const consent = window.localStorage.getItem(TRACKING_CONSENT_KEY);
        setVisible(consent !== 'accepted' && consent !== 'rejected');
      }
      catch { setVisible(true); }
    };
    check();
    window.addEventListener(TRACKING_PREFERENCES_RESET_EVENT, check);
    return () => window.removeEventListener(TRACKING_PREFERENCES_RESET_EVENT, check);
  }, []);

  const choose = (consent: TrackingConsent) => {
    try {
      window.localStorage.setItem(TRACKING_CONSENT_KEY, consent);
    } catch {
      // La elección se aplica durante esta visita aunque no pueda guardarse.
    }
    window.dispatchEvent(new CustomEvent(TRACKING_CONSENT_EVENT, { detail: consent }));
    setVisible(false);
  };

  if (!visible) return null;
  return <aside aria-label="Preferencias de privacidad" className="cookie-notice fixed inset-x-0 bottom-0 z-40 bg-[#1f3d1c] px-4 py-4 text-white shadow-xl sm:px-6">
    <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="max-w-3xl text-sm leading-6">Usamos Meta Pixel para medir visitas y mejorar nuestras campañas. Solo se activará si aceptas; puedes rechazarlo y cambiar tu elección después. <Link href="/cookies" className="font-semibold text-[#f3d48a] underline">Más información</Link>.</p>
      <div className="flex shrink-0 flex-wrap gap-3">
        <button type="button" onClick={() => choose('rejected')} className="rounded-full border border-white px-4 py-2 text-sm">Rechazar</button>
        <button type="button" onClick={() => choose('accepted')} className="rounded-full bg-[#f3d48a] px-4 py-2 text-sm font-semibold text-[#1f3d1c]">Aceptar Meta Pixel</button>
      </div>
    </div>
  </aside>;
}
