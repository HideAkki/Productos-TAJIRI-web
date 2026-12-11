import { createHash, timingSafeEqual } from "node:crypto";
import { settle } from "@/lib/store/billing";
import { storeDb, StoreError, storefront, uuid } from "@/lib/store/server";
import { transaction } from "@/lib/store/wompi";

export async function POST(request: Request) {
  return storefront(async () => {
    const db = storeDb(),
      secret = process.env.WOMPI_EVENTS_SECRET;
    if (!secret?.startsWith("test_events_"))
      throw new StoreError(503, "Eventos sin configurar.");
    const event = await request.json().catch(() => null);
    if (event?.environment !== "test" || event.event !== "transaction.updated")
      return { received: true };
    const props = event.signature?.properties,
      signature = event.signature?.checksum;
    if (
      !Array.isArray(props) ||
      !props.length ||
      typeof signature !== "string" ||
      !/^[a-f\d]{64}$/i.test(signature)
    )
      throw new StoreError(401, "Firma inválida.");
    const values = props.map((path: unknown) => {
      if (typeof path !== "string")
        throw new StoreError(401, "Firma inválida.");
      let value = event.data;
      for (const key of path.split(".")) {
        if (!value || !Object.hasOwn(value, key))
          throw new StoreError(401, "Firma inválida.");
        value = value[key];
      }
      return String(value);
    });
    const digest = createHash("sha256")
      .update(values.join("") + event.timestamp + secret)
      .digest();
    if (!timingSafeEqual(digest, Buffer.from(signature, "hex")))
      throw new StoreError(401, "Firma inválida.");
    const id = event.data?.transaction?.id;
    if (typeof id !== "string" || !uuid.test(event.data.transaction.reference))
      return { received: true };
    const tx = await transaction(id);
    if (tx.reference !== event.data.transaction.reference || tx.id !== id)
      throw new StoreError(400, "Referencia inválida.");
    await settle(db, tx);
    return { received: true };
  });
}
