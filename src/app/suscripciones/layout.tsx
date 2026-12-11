import { notFound } from "next/navigation";
import type { Metadata } from "next";

import "./suscripciones.css";
import StoreShell from "@/components/store/StoreShell";
import { isStoreVisible } from "@/lib/store/availability";

import { subscriptionTitle } from "@/lib/store/identity";

export const metadata: Metadata = {
  title: { default: subscriptionTitle, template: `%s | ${subscriptionTitle}` },
  description: "Elige los productos, arma tu paquete y selecciona la frecuencia de entrega de tu suscripción.",
  robots: { index: false, follow: false },
};

export default function StoreLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!isStoreVisible()) notFound();
  return <StoreShell>{children}</StoreShell>;
}
