'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
import Script from 'next/script';
declare global {interface Window {tajiriAttribution?: {sync:()=>void}; tajiriClarityTrack?: (path:string)=>void; tajiriGATrack?: (path:string)=>void; tajiriMetaTrack?: (path:string)=>void; tajiriTrack?: (path:string)=>void; tajiriConsent?: {sync:(show:boolean)=>void}}}
export default function Tracker(){
  const path=usePathname();
  useEffect(()=>{if(path){window.tajiriAttribution?.sync();window.tajiriConsent?.sync(true);window.tajiriTrack?.(path);window.tajiriMetaTrack?.(path);window.tajiriGATrack?.(path);window.tajiriClarityTrack?.(path);}},[path]);
  if (!path || /^\/admin(?:\/|$)/.test(path)) return null;
  return <><Script src="/consent.js" strategy="afterInteractive" onReady={()=>window.tajiriConsent?.sync(true)}/><Script src="/analytics.js" strategy="afterInteractive" onReady={()=>{window.tajiriTrack?.(window.location.pathname);}}/><Script src="/meta-pixel.js" strategy="afterInteractive" onReady={()=>window.tajiriMetaTrack?.(window.location.pathname)}/><Script src="/ga4.js" strategy="afterInteractive" onReady={()=>window.tajiriGATrack?.(window.location.pathname)}/>{path&&!/^\/admin(?:\/|$)/.test(path)&&<Script src="/clarity.js" strategy="afterInteractive" onReady={()=>window.tajiriClarityTrack?.(window.location.pathname)}/>}</>;
}
