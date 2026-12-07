import Script from "next/script";
import SiteHeader from "@/components/layout/SiteHeader";
import Hero from "@/components/home/Hero";
import Featured from "@/components/home/Featured";
import Catalog from "@/components/home/Catalog";
import Story from "@/components/home/Story";
import SiteFooter from "@/components/layout/SiteFooter";

export default function Home() {
  return <><a className="skip" href="#main">Saltar al contenido</a><SiteHeader/><main id="main"><Hero/><Featured/><Catalog/><Story/></main><SiteFooter/><Script src="/home-enhancements.js" strategy="afterInteractive"/></>;
}
