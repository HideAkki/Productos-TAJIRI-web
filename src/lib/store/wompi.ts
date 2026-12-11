import "server-only";
import { createHash } from "node:crypto";
import { StoreError } from "./server";

const base = "https://sandbox.wompi.co/v1";
function sandboxKeys() {
  const pub = process.env.WOMPI_PUBLIC_KEY,
    priv = process.env.WOMPI_PRIVATE_KEY,
    integrity = process.env.WOMPI_INTEGRITY_SECRET;
  if (
    process.env.TAJIRI_STORE_MODE !== "sandbox" ||
    !pub?.startsWith("pub_test_") ||
    !priv?.startsWith("prv_test_") ||
    !integrity?.startsWith("test_integrity_")
  )
    return null;
  return { pub, priv, integrity };
}
export function sandboxPaymentsEnabled() {
  return (
    sandboxKeys() !== null &&
    Boolean(process.env.WOMPI_EVENTS_SECRET?.startsWith("test_events_"))
  );
}
function keys() {
  const configured = sandboxKeys();
  if (!configured) throw new StoreError(503, "Falta configurar Wompi Sandbox.");
  return configured;
}
async function gateway(
  path: string,
  headers: Record<string, string>,
  data?: object,
) {
  const res = await fetch(base + path, {
    method: data ? "POST" : "GET",
    headers: { ...headers, "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok)
    throw new StoreError(
      502,
      "Wompi no confirmó la solicitud. Consulta su estado desde tu perfil.",
    );
  return (await res.json()).data;
}
export async function contracts() {
  const m = await gateway("/merchants/info", {
    "x-merchant-public-key": keys().pub,
  });
  return {
    terms: m.presigned_acceptance,
    personal: m.presigned_personal_data_auth,
  };
}
type BillingBox = {
  email: string;
  amount: number;
  method: "card" | "pse";
  source_id: string | null;
  acceptance: string;
  personal_auth: string;
};
function acceptance(box: BillingBox) {
  return {
    acceptance_token: box.acceptance,
    accept_personal_auth: box.personal_auth,
  };
}
export async function testSource(box: BillingBox) {
  const { pub, priv } = keys();
  // Fixed Sandbox fixture. The storefront never accepts real card details.
  const token = await gateway(
    "/tokens/cards",
    { Authorization: "Bearer " + pub },
    {
      number:
        process.env.WOMPI_SANDBOX_RESULT === "declined"
          ? "4111111111111111"
          : "4242424242424242",
      cvc: "123",
      exp_month: "12",
      exp_year: String(new Date().getUTCFullYear() + 2).slice(-2),
      card_holder: "Cliente de prueba",
    },
  );
  const source = await gateway(
    "/payment_sources",
    { Authorization: "Bearer " + priv },
    {
      type: "CARD",
      token: token.id,
      customer_email: box.email,
      ...acceptance(box),
    },
  );
  if (source.status !== "AVAILABLE" || !source.id)
    throw new StoreError(502, "La tarjeta de prueba no está disponible.");
  return String(source.id);
}
export async function transact(box: BillingBox, reference: string) {
  const { priv, integrity } = keys();
  const signature = createHash("sha256")
    .update(reference + box.amount + "COP" + integrity)
    .digest("hex");
  const method =
    box.method === "card"
      ? {
          payment_source_id: Number(box.source_id),
          recurrent: true,
          payment_method: { installments: 1 },
        }
      : {
          payment_method: {
            type: "PSE",
            user_type: 0,
            user_legal_id_type: "CC",
            user_legal_id: "1099888777",
            financial_institution_code:
              process.env.WOMPI_SANDBOX_RESULT === "declined" ? "2" : "1",
            payment_description: "Suscripción de prueba",
          },
        };
  return gateway(
    "/transactions",
    { Authorization: "Bearer " + priv },
    {
      reference,
      amount_in_cents: box.amount,
      currency: "COP",
      customer_email: box.email,
      signature,
      ...acceptance(box),
      ...method,
    },
  );
}
export function transaction(id: string) {
  return gateway("/transactions/" + encodeURIComponent(id), {
    Authorization: "Bearer " + keys().priv,
  });
}
