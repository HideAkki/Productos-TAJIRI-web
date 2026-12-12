import type { commercialReport, productionReport } from "@/lib/store/reports";
import type { CatalogPackage, CatalogProduct } from "../store/store-data";
import type { Frequency } from "../store/frequency";
export type Day = { day: string; views: number; entries: number };
export type Page = { path: string; views: number; entries: number };
export type Summary = {
  views: number;
  entries: number;
  today: string;
  days: Day[];
  pages: Page[];
};
export type InstagramStatus = {
  status: string;
  last_sync: string | null;
  last_attempt: string | null;
  last_renewal: string | null;
  expires_at: string | null;
  error_code: string | null;
  count: number;
};
export const orderStates = {
  pending: "Por preparar",
  preparing: "En preparación",
  shipped: "Enviado",
  delivered: "Entregado",
} as const;
export type OrderState = keyof typeof orderStates;
export type AdminOrder = {
  delivery_day?: string;
  id: string;
  created_at: string;
  state: OrderState;
  email: string;
  delivery: { phone?: string; name?: string; city?: string; address?: string };
  items: {
    name: string;
    quantity: number;
    contents?: {
      id: string;
      quantity: number;
      unitPrice?: number;
      name?: string;
    }[];
  }[];
  amount: number;
  method: "card" | "pse";
};
export const ordersPageSize = 20;
export const customerSubscriptionStates = {
  pending: "Pendiente de activación",
  active: "Activa",
  paused: "Pausada",
  failed: "Con fallo de pago",
  cancelled: "Cancelada",
} as const;
export const customerChargeStates = {
  APPROVED: "Aprobado",
  PENDING: "Pendiente",
  DECLINED: "Rechazado",
  ERROR: "Error de cobro",
  VOIDED: "Anulado",
} as const;
export type CustomerFilter =
  "" | "none" | keyof typeof customerSubscriptionStates;
export type AdminCustomer = {
  id: string;
  email: string;
  name: string | null;
  city: string | null;
  registered_at: string;
  subscriptions: {
    id: string;
    packages: string | null;
    state: keyof typeof customerSubscriptionStates;
    due_at: string;
    renewal_due: boolean;
    method: "card" | "pse";
    amount: number;
    months: number | null;
    frequency?: Frequency | null;
    approved_count: number;
    last_charge: keyof typeof customerChargeStates | null;
  }[];
};
export const customersPageSize = 20;
export class SessionExpiredError extends Error {}
export function makeAnalyticsAPI(base: string, key: string) {
  let token = "";
  async function request(path: string, init: RequestInit = {}, auth = true) {
    if (!base || !key)
      throw new Error("Faltan las variables de Supabase en .env.local.");
    const url = new URL(path, base);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      key.startsWith("sb_secret_")
    )
      throw new Error("Configuración pública de Supabase inválida.");
    if (auth && !token)
      throw new SessionExpiredError("Inicia sesión nuevamente.");
    const r = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        apikey: key,
        ...(auth ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    if (!r.ok) {
      if ((r.status === 401 || r.status === 403) && auth) {
        token = "";
        throw new SessionExpiredError(
          "Tu sesión ha caducado. Inicia sesión nuevamente.",
        );
      }
      const detail = await r.json().catch(() => null);
      if (
        detail &&
        typeof detail === "object" &&
        "message" in detail &&
        typeof detail.message === "string"
      ) {
        throw new Error(detail.message);
      }
      if (r.status === 404 && path === "/rest/v1/rpc/tajiri_admin_customers")
        throw new Error(
          "Ejecuta supabase/store-admin-customers.sql en el proyecto de Supabase para habilitar Clientes.",
        );
      if (
        path.startsWith("/rest/v1/tajiri_test_orders?") ||
        path === "/rest/v1/rpc/tajiri_admin_advance_order"
      ) {
        if (r.status === 404)
          throw new Error(
            "Ejecuta supabase/store-admin-orders.sql en el proyecto de Supabase.",
          );
        if (r.status === 409)
          throw new Error(
            "El estado del pedido cambió. Revisa el estado actual antes de continuar.",
          );
      }
      throw new Error(
        !auth && r.status === 400
          ? "Correo o contraseña incorrectos."
          : r.status === 404
            ? "Ejecuta supabase/analytics-setup.sql en Supabase."
            : `No se pudo consultar Supabase (HTTP ${r.status}). Verifica la sesión y los permisos.`,
      );
    }
    return r;
  }
  async function storeAdminRequest(
    method: string,
    pack?: CatalogPackage | CatalogProduct | { day: string },
    resource = "catalogo",
  ) {
    if (!token) throw new SessionExpiredError("Inicia sesión nuevamente.");
    const res = await fetch("/api/suscripciones/" + resource, {
      method,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: pack ? JSON.stringify(pack) : undefined,
    });
    if (res.status === 401 || res.status === 403) {
      token = "";
      throw new SessionExpiredError(
        "Inicia sesión con una cuenta administradora.",
      );
    }
    const data = await res.json();
    if (!res.ok)
      throw new Error(data.error || "No se pudo actualizar el catálogo.");
    return data;
  }
  return {
    async login(email: string, password: string) {
      token = "";
      const r = await request(
        "/auth/v1/token?grant_type=password",
        { method: "POST", body: JSON.stringify({ email, password }) },
        false,
      );
      const data = await r.json();
      if (typeof data.access_token !== "string")
        throw new Error("No se pudo iniciar sesión.");
      token = data.access_token;
      try {
        const check = await request(
          "/rest/v1/tajiri_admins?select=user_id&limit=1",
        );
        const admins = await check.json();
        if (
          !Array.isArray(admins) ||
          !admins.some((a) => a && typeof a.user_id === "string" && a.user_id)
        )
          throw new Error(
            "Esta cuenta no está autorizada para entrar al panel.",
          );
      } catch (e) {
        token = "";
        throw e;
      }
      return String(data.user?.email || email);
    },
    async summary(days: number): Promise<Summary> {
      if (![7, 30, 90].includes(days)) throw new Error("Periodo inválido.");
      const r = await request("/rest/v1/rpc/tajiri_analytics_summary", {
        method: "POST",
        body: JSON.stringify({ p_days: days }),
      });
      const data = await r.json();
      if (!validSummary(data))
        throw new Error("Respuesta de estadísticas inválida.");
      return data;
    },
    async commercial(
      days: number,
    ): Promise<Awaited<ReturnType<typeof commercialReport>>> {
      return storeAdminRequest("GET", undefined, "informes?dias=" + days);
    },
    async production(
      day: string,
    ): Promise<Awaited<ReturnType<typeof productionReport>>> {
      return storeAdminRequest(
        "GET",
        undefined,
        "informes?fecha=" + encodeURIComponent(day),
      );
    },
    async calendar(method = "GET", day?: string): Promise<{ days: string[] }> {
      return storeAdminRequest(method, day ? { day } : undefined, "calendario");
    },
    async catalog(): Promise<{
      packages: CatalogPackage[];
      products: CatalogProduct[];
    }> {
      return storeAdminRequest("GET");
    },
    async changeProduct(method: "POST" | "PATCH", product: CatalogProduct) {
      await storeAdminRequest(method, product, "productos");
    },
    async changePackage(
      method: "POST" | "PATCH" | "DELETE",
      pack: CatalogPackage,
    ) {
      await storeAdminRequest(method, pack);
    },
    async customers(
      search: string,
      state: CustomerFilter,
      page: number,
    ): Promise<AdminCustomer[]> {
      const result = await request("/rest/v1/rpc/tajiri_admin_customers", {
        method: "POST",
        body: JSON.stringify({
          p_search: search,
          p_state: state,
          p_page: page,
        }),
      });
      return result.json();
    },
    async orders(
      state: OrderState | "",
      email: string,
      page: number,
    ): Promise<AdminOrder[]> {
      const query = new URLSearchParams({
        select:
          "id,created_at,delivery_day,state,email,delivery,items,amount,method",
        order: "created_at.desc,id.desc",
        offset: String(page * ordersPageSize),
        limit: String(ordersPageSize + 1),
      });
      if (state) query.set("state", "eq." + state);
      if (email) query.set("email", "ilike.*" + email + "*");
      const result = await request("/rest/v1/tajiri_test_orders?" + query);
      return result.json();
    },
    async advanceOrder(id: string, to: OrderState) {
      await request("/rest/v1/rpc/tajiri_admin_advance_order", {
        method: "POST",
        body: JSON.stringify({ p_id: id, p_to: to }),
      });
    },
    async instagramStatus(): Promise<InstagramStatus> {
      const r = await request("/rest/v1/rpc/tajiri_ig_status", {
        method: "POST",
        body: "{}",
      });
      const data = await r.json();
      if (
        !data ||
        !["pending", "ready", "error", "reauthorize"].includes(data.status) ||
        !Number.isInteger(data.count) ||
        data.count < 0 ||
        data.count > 24
      )
        throw new Error("Estado de Instagram no disponible.");
      return data;
    },
    async logout() {
      try {
        if (token)
          await request("/auth/v1/logout?scope=local", { method: "POST" });
      } finally {
        token = "";
      }
    },
  };
}

function validSummary(value: unknown): value is Summary {
  if (!value || typeof value !== "object") return false;
  const s = value as Summary;
  const count = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  const date = (v: unknown) =>
    typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const totals = (v: { views: number; entries: number }) =>
    v && count(v.views) && count(v.entries) && v.entries <= v.views;
  return (
    totals(s) &&
    date(s.today) &&
    Array.isArray(s.days) &&
    s.days.length <= 90 &&
    s.days.every((d) => totals(d) && date(d.day)) &&
    Array.isArray(s.pages) &&
    s.pages.length <= 100 &&
    s.pages.every(
      (p) =>
        totals(p) &&
        typeof p.path === "string" &&
        p.path.startsWith("/") &&
        p.path.length <= 120,
    )
  );
}
