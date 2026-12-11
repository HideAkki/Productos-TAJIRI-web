import { chargeBox, refreshCharge } from "@/lib/store/billing";
import { storeDb, StoreError, storefront } from "@/lib/store/server";

export async function POST(request: Request) {
  return storefront(async () => {
    const secret = process.env.STORE_CRON_SECRET;
    if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
      throw new StoreError(401, "Acceso no autorizado.");
    const db = storeDb();
    const { data: pending } = await db
      .from("tajiri_test_charges")
      .select("id,processor_id")
      .eq("status", "PENDING")
      .not("processor_id", "is", null)
      .throwOnError();
    const { data: due } = await db
      .from("tajiri_test_boxes")
      .select("id")
      .eq("method", "card")
      .in("state", ["pending", "active", "failed"])
      .lte("due_at", new Date().toISOString())
      .or("retry_at.is.null,retry_at.lte." + new Date().toISOString())
      .order("due_at")
      .throwOnError();
    let errors = 0;
    for (const charge of pending) {
      try {
        await refreshCharge(db, charge.id, charge.processor_id);
      } catch {
        errors++;
      }
    }
    for (const box of due) {
      try {
        await chargeBox(db, box.id, false);
      } catch {
        errors++;
      }
    }
    if (errors)
      throw new StoreError(502, "Hay cobros pendientes de conciliación.");
    return { revisados: pending.length, programados: due.length };
  });
}
