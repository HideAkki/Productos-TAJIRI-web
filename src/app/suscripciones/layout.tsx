import { notFound } from "next/navigation";
import type { Metadata } from "next";

import "./suscripciones.css";
import StoreShell from "@/components/store/StoreShell";
import { isStoreVisible } from "@/lib/store/availability";

import { subscriptionIdentity, subscriptionDescriptor, subscriptionTagline } from "@/lib/store/identity";

export const metadata: Metadata = {
  title: { default: subscriptionIdentity, template: `%s | ${subscriptionIdentity}` },
  description: `${subscriptionDescriptor}. ${subscriptionTagline}`,
  robots: { index: false, follow: false },
};

export default function StoreLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (!isStoreVisible()) notFound();
  return <StoreShell>{children}</StoreShell>;
}
