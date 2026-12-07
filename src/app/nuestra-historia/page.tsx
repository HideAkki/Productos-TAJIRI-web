import type { Metadata } from "next";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import HistoryPage from "@/components/history/HistoryPage";
export const metadata: Metadata = {title:"Nuestra historia | PRODUCTOS TAJIRI®",description:"Descubre el origen, las primeras victorias y el renacimiento de Productos Tajiri."};
export default function Page(){return <><a className="skip" href="#main">Saltar al contenido</a><SiteHeader historyPage/><main id="main"><HistoryPage/></main><SiteFooter/></>}
