import { storeDb, StoreError, uuid } from "./server";
import { testSource, transact, transaction } from "./wompi";

type Db = ReturnType<typeof storeDb>;
type Tx = {
  id: string;
  reference: string;
  currency: string;
  amount_in_cents: number;
  status: string;
  payment_method_type: string;
  payment_method?: { type?: string; extra?: { async_payment_url?: string } };
};
export async function settle(db: Db, tx: Tx) {
  const method = (
    tx.payment_method_type ||
    tx.payment_method?.type ||
    ""
  ).toLowerCase();
  if (
    !uuid.test(tx.reference) ||
    !tx.id ||
    tx.currency !== "COP" ||
    !["card", "pse"].includes(method)
  )
    throw new StoreError(400, "Transacción inválida.");
  await db
    .rpc("tajiri_test_settle", {
      p_ref: tx.reference,
      p_tx: tx.id,
      p_status: tx.status,
      p_amount: tx.amount_in_cents,
      p_method: method,
    })
    .throwOnError();
}
export async function chargeBox(db: Db, id: string, manual: boolean) {
  const { data: ref } = await db
    .rpc("tajiri_test_claim", { p_box: id, p_manual: manual })
    .throwOnError();
  if (!ref) return;
  const { data: box } = await db
    .from("tajiri_test_boxes")
    .select("*")
    .eq("id", id)
    .single()
    .throwOnError();
  if (box.state === "cancelled") return;
  if (box.method === "card" && !box.source_id) {
    box.source_id = await testSource(box);
    await db
      .from("tajiri_test_boxes")
      .update({ source_id: box.source_id })
      .eq("id", id)
      .throwOnError();
  }
  const tx = await transact(box, ref);
  if (tx.reference !== ref)
    throw new StoreError(502, "Referencia de cobro inesperada.");
  await settle(db, tx);
}
export async function refreshCharge(db: Db, ref: string, id: string) {
  const tx: Tx = await transaction(id);
  if (tx.reference !== ref || tx.id !== id)
    throw new StoreError(502, "Referencia de cobro inesperada.");
  await settle(db, tx);
  const url = tx.payment_method?.extra?.async_payment_url;
  return tx.status === "PENDING" &&
    typeof url === "string" &&
    url.startsWith("https://")
    ? url
    : null;
}
