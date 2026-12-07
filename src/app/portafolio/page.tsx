import type { Metadata } from "next";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import Portfolio from "@/components/portfolio/Portfolio";
export const metadata: Metadata = {title:"Portafolio | PRODUCTOS TAJIRI®",description:"Portafolio de productos artesanales de Tajiri."};
export default function Page(){return <><a className="skip" href="#main">Saltar al contenido</a><SiteHeader portfolioPage/><main id="main"><Portfolio/></main><SiteFooter/></>}
