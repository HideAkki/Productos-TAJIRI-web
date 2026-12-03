'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  TRACKING_CONSENT_EVENT,
  TRACKING_CONSENT_KEY,
  TRACKING_PREFERENCES_RESET_EVENT,
  type TrackingConsent,
} from '@/lib/cookie-consent';

declare global {
  interface Window {
    fbq?: (...args: string[]) => void;
  }
}

const PIXEL_ID = '1151851147387994';

export default function MetaPixel() {
  const pathname = usePathname();
  const [consented, setConsented] = useState(false);
  const [ready, setReady] = useState(false);
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    const checkConsent = () => {
      try {
        setConsented(window.localStorage.getItem(TRACKING_CONSENT_KEY) === 'accepted');
      } catch {
        setConsented(false);
      }
    };
    const handleConsentChange = (event: Event) => {
      const consent = (event as CustomEvent<TrackingConsent>).detail;
      setConsented(consent === 'accepted');
      window.fbq?.('consent', consent === 'accepted' ? 'grant' : 'revoke');
    };
    const handlePreferencesReset = () => {
      setConsented(false);
      window.fbq?.('consent', 'revoke');
    };

    checkConsent();
    window.addEventListener(TRACKING_CONSENT_EVENT, handleConsentChange);
    window.addEventListener(TRACKING_PREFERENCES_RESET_EVENT, handlePreferencesReset);
    return () => {
      window.removeEventListener(TRACKING_CONSENT_EVENT, handleConsentChange);
      window.removeEventListener(TRACKING_PREFERENCES_RESET_EVENT, handlePreferencesReset);
    };
  }, []);

  useEffect(() => {
    if (!consented || !ready || lastTrackedPath.current === pathname) return;
    window.fbq?.('track', 'PageView');
    lastTrackedPath.current = pathname;
  }, [consented, pathname, ready]);

  useEffect(() => {
    if (!consented) {
      setReady(false);
      lastTrackedPath.current = null;
    }
  }, [consented]);

  if (!consented) return null;

  return (
    <Script id="meta-pixel" strategy="afterInteractive" onReady={() => setReady(true)}>
      {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${PIXEL_ID}');`}
    </Script>
  );
}
