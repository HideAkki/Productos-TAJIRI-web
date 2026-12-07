import type { Metadata } from "next";
import Script from "next/script";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import ProductDirectory from "@/components/products/ProductDirectory";

export const metadata: Metadata = { title: "Nuestros productos | PRODUCTOS TAJIRI®", description: "Explora las nueve referencias del catálogo actual de Productos Tajiri." };
export default function ProductsPage() {
  return <><a className="skip" href="#main">Saltar al contenido</a><SiteHeader productsPage/><main id="main"><ProductDirectory/></main><SiteFooter/><Script src="/home-enhancements.js" strategy="afterInteractive"/></>;
}
