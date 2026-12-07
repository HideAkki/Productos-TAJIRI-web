import { Suspense } from "react";
import Script from "next/script";
import Tracker from "@/components/analytics/Tracker";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.productostajiri.com"),
  title: "PRODUCTOS TAJIRI® | Recrear la tradición, sin traicionarla",
  description: "Descubre Productos Tajiri: productos artesanales, tradicionales e innovadores. Café, cacao, lácteos y sabores de lo nuestro.",
  icons: { icon: "/images/brand/logo-tajiri.webp" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es-CO"><head><Script src="/attribution.js" strategy="beforeInteractive"/><link rel="stylesheet" href="/consent.css"/></head><body>{children}<Suspense fallback={null}><Tracker/></Suspense></body></html>;
}
