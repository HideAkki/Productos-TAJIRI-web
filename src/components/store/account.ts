"use client";
import { createClient, type User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import {
  resolveStoreUrl,
  storePublicKey as key,
  validStoreUrl,
} from "./account-config";

const url = resolveStoreUrl();
const configured = validStoreUrl(url) && !!key && !key.startsWith("sb_secret_");
let client: ReturnType<typeof createClient> | undefined;
export function account() {
  if (!validStoreUrl(url) || !key || key.startsWith("sb_secret_"))
    throw new Error("Falta configurar las cuentas de prueba de Supabase.");
  return (client ??= createClient(url, key, {
    auth: { storageKey: "tajiri-store-test-account" },
  }));
}
export function useCustomer() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!configured) return;
    const { data } = account().auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return { user, ready: ready || !configured };
}
export async function storeRequest(
  path: string,
  method = "GET",
  body?: object,
) {
  const { data } = await account().auth.getSession();
  if (!data.session) throw new Error("Inicia sesión para continuar.");
  const res = await fetch("/api/suscripciones/" + path, {
    method,
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + data.session.access_token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await res.json();
  if (!res.ok)
    throw new Error(result.error || "No pudimos completar la solicitud.");
  return result;
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "No pudimos completar la solicitud.";
