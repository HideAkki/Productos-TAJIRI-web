"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { selectedFrequency, type Frequency } from "./frequency";
import type { User } from "@supabase/supabase-js";
import { account, useCustomer, storeRequest, message } from "./account";
import {
  resolveCart,
  productOptions,
  availablePack,
  type StoreProduct,
  priceOf,
  findProduct,
  type Line,
  type StorePackage,
  type CatalogPackage,
  type CartItem,
} from "./store-data";

const event = "tajiri-box-change";
function subscribe(fn: () => void) {
  window.addEventListener(event, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(event, fn);
    window.removeEventListener("storage", fn);
  };
}
function useStored(key: string, temporary: boolean) {
  function snapshot() {
    try {
      return (temporary ? sessionStorage : localStorage).getItem(key) || "";
    } catch {
      return "";
    }
  }
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  function write(value: unknown) {
    (temporary ? sessionStorage : localStorage).setItem(
      key,
      JSON.stringify(value),
    );
    window.dispatchEvent(new Event(event));
  }
  return { raw, write, snapshot };
}
function parse(raw: string) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function availableLines(raw: string, packages: StorePackage[]): Line[] {
  const lines = parse(raw);
  return Array.isArray(lines)
    ? lines.filter((line) => packages.some((p) => p.id === line?.id))
    : [];
}
type Draft = { name: string; contents: Line[] };
type Preferences = { frequency: Frequency; payment: "pse" | "card" };
type State = {
  preferences: Preferences;
  setPreferences: (value: Preferences) => void;
  retryCatalog?: () => void;
  user: User | null;
  ready: boolean;
  signingOut: boolean;
  signOut: () => Promise<void>;
  catalog: CatalogPackage[];
  options: StoreProduct[];
  catalogReady: boolean;
  personal: StorePackage[];
  personalReady: boolean;
  items: CartItem[];
  draft: Draft;
  error: string;
  setDraft: (draft: Draft) => void;
  setCart: (lines: Line[]) => void;
  addPack: (pack: StorePackage) => void;
  savePack: () => Promise<StorePackage>;
  openCart: () => void;
  closeCart: () => void;
  cartOpen: boolean;
};
const Context = createContext<State | null>(null);
export function useWorkspace() {
  const s = useContext(Context);
  if (!s) throw new Error("Falta el espacio de suscripciones.");
  return s;
}
export function StoreWorkspace({ children }: { children: ReactNode }) {
  const { user, ready } = useCustomer();
  return (
    <Scoped key={user?.id || "guest"} user={user} ready={ready}>
      {children}
    </Scoped>
  );
}
function Scoped({
  children,
  user,
  ready,
}: {
  children: ReactNode;
  user: User | null;
  ready: boolean;
}) {
  const owner = user?.id || "guest";
  const preferencesKey = "tj-preferences-" + owner;
  const saved = useStored(preferencesKey, true);
  const stored = parse(saved.raw);
  const preferences: Preferences = {
    frequency: selectedFrequency(stored?.frequency),
    payment: stored?.payment === "pse" ? "pse" : "card",
  };
  const cart = useStored("tj-cart-" + owner, false),
    recipe = useStored("tj-draft-" + owner, true);
  const [personal, setPersonal] = useState<StorePackage[]>([]),
    [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(""),
    [cartOpen, setOpen] = useState(false);

  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    if (!user || signingOut) return;
    setSigningOut(true);
    try {
      const result = await account().auth.signOut();
      if (result.error) throw result.error;
    } catch (err) {
      setError("No se pudo cerrar la sesión. " + message(err));
    } finally {
      setSigningOut(false);
    }
  }
  const [catalog, setCatalog] = useState<CatalogPackage[] | null>(null);
  const [options, setOptions] = useState<StoreProduct[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [catalogError, setCatalogError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;
    async function loadCatalog(retries: number) {
      let retryable = true;
      try {
        const res = await fetch("/api/suscripciones/catalogo", {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        });
        if (!res.ok) {
          retryable =
            res.status >= 500 || res.status === 408 || res.status === 429;
          throw Error("Catálogo no disponible.");
        }
        const data = await res.json();
        if (signal.aborted) return;
        const current = productOptions(data.products);
        const available = data.packages.filter((pack: CatalogPackage) =>
          availablePack(pack, current),
        );
        setOptions(current);
        setCatalog(available);
      } catch {
        if (signal.aborted) return;
        if (retryable && retries < 2) {
          timer = window.setTimeout(
            () => void loadCatalog(retries + 1),
            500 * 2 ** retries,
          );
          return;
        }
        setCatalogError("No se pudo cargar el catálogo.");
      }
    }
    void loadCatalog(0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [attempt]);
  const customerId = user?.id;
  useEffect(() => {
    if (!customerId || !catalog) return;
    let live = true;
    async function load(catalog: CatalogPackage[]) {
      try {
        const guestPreferences = sessionStorage.getItem("tj-preferences-guest");
        if (guestPreferences) {
          sessionStorage.setItem(preferencesKey, guestPreferences);
          sessionStorage.removeItem("tj-preferences-guest");
        }
        const guestCart = localStorage.getItem("tj-cart-guest");
        if (guestCart) {
          const stored = parse(localStorage.getItem("tj-cart-" + owner) || "");
          const mine: Line[] = Array.isArray(stored) ? stored : [];
          for (const line of resolveCart(
            availableLines(guestCart, catalog),
            [],
            catalog,
            options,
          )) {
            const match = mine.find((entry) => entry.id === line.id);
            if (match) match.quantity += line.quantity;
            else mine.push({ id: line.id, quantity: line.quantity });
          }
          localStorage.setItem("tj-cart-" + owner, JSON.stringify(mine));
          localStorage.removeItem("tj-cart-guest");
        }
        const guestDraft = parse(
          sessionStorage.getItem("tj-draft-guest") || "",
        );
        if (guestDraft?.contents?.length) {
          // Continue the selection that led the visitor to sign in.
          sessionStorage.setItem(
            "tj-draft-" + owner,
            JSON.stringify(guestDraft),
          );
        }
        sessionStorage.removeItem("tj-draft-guest");
        window.dispatchEvent(new Event(event));
      } catch {
        if (live)
          setError(
            "No se pudo recuperar el borrador o el carrito de este navegador.",
          );
      }
      const result = await storeRequest("paquetes");
      if (live) {
        setPersonal(result.packages);
        setLoaded(true);
      }
    }
    void load(catalog).catch((e) => {
      if (live) setError(message(e));
    });
    return () => {
      live = false;
    };
  }, [customerId, owner, catalog, options, preferencesKey]);
  const source = parse(recipe.raw);
  const draft: Draft = {
    name: typeof source?.name === "string" ? source.name : "",
    contents: Array.isArray(source?.contents)
      ? source.contents.flatMap((line: Line) => {
          const product = line && findProduct(line.id, options);
          return product &&
            !product.archived &&
            Number.isSafeInteger(line.quantity) &&
            line.quantity > 0
            ? [{ id: product.id, quantity: line.quantity }]
            : [];
        })
      : [],
  };
  let items: CartItem[] = [];
  try {
    if (catalog)
      items = resolveCart(
        availableLines(cart.raw, [
          ...catalog,
          ...personal.filter((p) => availablePack(p, options)),
        ]),
        personal,
        catalog,
        options,
      );
  } catch {
    /* Old or unavailable recipes cannot be checked out. */
  }
  function setCart(lines: Line[]) {
    resolveCart(lines, personal, catalog || [], options);
    cart.write(lines.map(({ id, quantity }) => ({ id, quantity })));
  }
  function addPack(pack: StorePackage) {
    if (!catalog || !ready || (user && !loaded)) return;
    const lines = items.map(({ id, quantity }) => ({ id, quantity }));
    const existing = lines.find((l) => l.id === pack.id);
    if (existing) existing.quantity++;
    else lines.push({ id: pack.id, quantity: 1 });
    try {
      setCart(lines);
      setOpen(true);
    } catch (e) {
      setError(message(e));
    }
  }
  function setDraft(value: Draft) {
    try {
      priceOf(value.contents, options);
      recipe.write(value);
    } catch (e) {
      setError(message(e));
    }
  }
  async function savePack() {
    const id = source?.id || crypto.randomUUID();
    const request = { ...draft, id };
    recipe.write(request);
    const { pack } = await storeRequest("paquetes", "POST", request);
    setPersonal((prev) => [
      pack,
      ...prev.filter((saved) => saved.id !== pack.id),
    ]);
    if (parse(recipe.snapshot())?.id === id)
      setDraft({ name: "", contents: [] });
    return pack;
  }
  return (
    <Context.Provider
      value={{
        user,
        options,
        ready,
        signOut,
        signingOut,
        catalog: catalog || [],
        catalogReady: catalog !== null,
        personal,
        personalReady: !!catalog && (!user || loaded),
        items,
        draft,
        preferences,
        setPreferences(value) {
          try {
            saved.write(value);
          } catch {
            setError(
              "No se pudieron guardar las preferencias en este navegador.",
            );
          }
        },
        retryCatalog: catalogError
          ? () => {
              setCatalogError("");
              setAttempt((n) => n + 1);
            }
          : undefined,
        error: catalogError || error,
        setDraft,
        setCart,
        addPack,
        savePack,
        openCart: () => setOpen(true),
        closeCart: () => setOpen(false),
        cartOpen,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function adjust(contents: Line[], id: string, quantity: number) {
  const rest = contents.filter((l) => l.id !== id);
  return quantity > 0 ? [...rest, { id, quantity }] : rest;
}
