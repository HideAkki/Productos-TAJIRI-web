import "server-only";
import {
  validStoreUrl,
  resolveStoreUrl,
} from "@/components/store/account-config";
import { createClient } from "@supabase/supabase-js";

export class StoreError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function storeDb() {
  const url = resolveStoreUrl();
  const key = process.env.STORE_SUPABASE_SECRET_KEY;
  if (
    process.env.TAJIRI_STORE_MODE !== "sandbox" ||
    !validStoreUrl(url) ||
    !key
  )
    throw new StoreError(503, "El entorno de pruebas aún no está configurado.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function customer(
  request: Request,
  db: ReturnType<typeof storeDb>,
) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer "))
    throw new StoreError(401, "Inicia sesión para continuar.");
  const { data, error } = await db.auth.getUser(header.slice(7));
  if (error || !data.user?.email)
    throw new StoreError(401, "Tu sesión ha caducado.");
  return data.user;
}
export async function storefront(action: () => Promise<unknown>) {
  try {
    return Response.json(await action(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const known = err instanceof StoreError;
    return Response.json(
      {
        error: known
          ? err.message
          : "No se pudo completar la operación. Inténtalo de nuevo.",
      },
      {
        status: known ? err.status : 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
export const uuid =
  /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export async function input(request: Request) {
  const value = await request.json().catch(() => null);
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new StoreError(400, "Solicitud inválida.");
  return value;
}

export async function admin(request: Request, db: ReturnType<typeof storeDb>) {
  const user = await customer(request, db);
  const { data } = await db
    .from("tajiri_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle()
    .throwOnError();
  if (!data)
    throw new StoreError(
      403,
      "Solo los administradores pueden gestionar el catálogo.",
    );
}
