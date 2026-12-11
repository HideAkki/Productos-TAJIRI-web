import Script from "next/script";
import { ArrowRight } from "lucide-react";
import SiteHeader from "@/components/layout/SiteHeader";
import Hero from "@/components/home/Hero";
import Featured from "@/components/home/Featured";
import Catalog from "@/components/home/Catalog";
import Story from "@/components/home/Story";
import SiteFooter from "@/components/layout/SiteFooter";
import { subscriptionTitle } from "@/lib/store/identity";
import { isStoreVisible } from "@/lib/store/availability";

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">Saltar al contenido</a>
      <SiteHeader />
      <main id="main">
        {isStoreVisible() && (
          <a href="/suscripciones" className="home-subscriptions">
            <span className="home-subscriptions-title">{subscriptionTitle}</span>
            <span className="home-subscriptions-copy">Arma tu paquete con tus productos favoritos.</span>
            <span className="home-subscriptions-action">Explorar la demo <ArrowRight size={17} aria-hidden="true" /></span>
          </a>
        )}
        <Hero />
        <Featured />
        <Catalog />
        <Story />
      </main>
      <SiteFooter />
      <Script src="/home-enhancements.js" strategy="afterInteractive" />
    </>
  );
}
