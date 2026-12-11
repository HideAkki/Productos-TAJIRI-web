import { sandboxPaymentsEnabled } from "@/lib/store/wompi";
import { productCatalog } from "@/lib/store/products";
import {
  quoteBox,
  productOptions,
  type StorePackage,
} from "@/components/store/store-data";
import {
  customer,
  input,
  storeDb,
  StoreError,
  storefront,
  uuid,
} from "@/lib/store/server";
import { catalog } from "@/lib/store/catalog";
import { readDelivery } from "@/components/store/delivery";
import { chargeBox, refreshCharge } from "@/lib/store/billing";

import {
  covered,
  minimumDelivery,
  bogotaToday,
  validDay,
} from "@/components/store/fulfillment";
import { editQuote, snapshot } from "@/components/store/subscription-items";

const boxes = "tajiri_test_boxes";
const charges = "tajiri_test_charges";
const publicFields =
  "id,items,frequency,months,amount,method,state,due_at,created_at,delivery,delivery_day,revision,changes,retry_at,tajiri_test_charges(id,status,created_at,notice,due_at),tajiri_test_orders(id,state,delivery_day,delivery,items,amount,created_at)";

function deliveryFrom(metadata: Record<string, unknown>) {
  const delivery = readDelivery(metadata);
  if (!delivery)
    throw new StoreError(
      400,
      "Completa el nombre, teléfono, ciudad y dirección en Mi perfil.",
    );
  if (!covered(delivery.city))
    throw new StoreError(
      400,
      "La dirección está fuera del Área Metropolitana de Bucaramanga.",
    );
  return delivery;
}

export async function GET(request: Request) {
  return storefront(async () => {
    const db = storeDb(),
      user = await customer(request, db);
    const { data } = await db
      .from(boxes)
      .select(publicFields)
      .eq("customer", user.id)
      .order("created_at", { ascending: false })
      .throwOnError();
    return { boxes: data };
  });
}
export async function POST(request: Request) {
  return storefront(async () => {
    const db = storeDb(),
      user = await customer(request, db),
      body = await input(request);
    if (
      !uuid.test(body.id) ||
      !["card", "pse"].includes(body.method) ||
      body.authorized !== true ||
      ![body.terms, body.personal].every(
        (s) => typeof s === "string" && s.length > 0 && s.length <= 8192,
      )
    )
      throw new StoreError(400, "Confirma el método y las autorizaciones.");
    const delivery = deliveryFrom(user.user_metadata);
    if (
      body.expectedDelivery &&
      (body.expectedDelivery.city !== delivery.city ||
        body.expectedDelivery.address !== delivery.address)
    )
      throw new StoreError(
        409,
        "Tu dirección cambió. Recarga la página y confirma los datos de entrega.",
      );
    const ids: string[] = [];
    if (Array.isArray(body.items))
      for (const line of body.items) {
        if (typeof line?.id === "string" && uuid.test(line.id))
          ids.push(line.id);
      }
    let privatePackages: StorePackage[] = [];
    if (ids.length) {
      const { data } = await db
        .from("tajiri_test_packages")
        .select("id,name,contents")
        .eq("customer", user.id)
        .in("id", ids)
        .throwOnError();
      privatePackages = data;
    }
    const [publicPackages, products] = await Promise.all([
      catalog(db),
      productCatalog(db),
    ]);
    const options = productOptions(products);
    if (Array.isArray(body.items)) {
      for (const line of body.items) {
        const pack = publicPackages.find((p) => p.id === line?.id);
        if (pack && pack.revision !== (line.revision ?? 0))
          throw new StoreError(
            409,
            "La composición de un paquete cambió. Recarga la página y revisa el total antes de confirmar.",
          );
      }
    }
    let quote;
    try {
      quote = quoteBox(
        body.items,
        body.frequency ?? (body.months === 1 ? "monthly" : null),
        privatePackages,
        publicPackages,
        options,
      );
    } catch (err) {
      throw new StoreError(
        400,
        err instanceof Error ? err.message : "Carrito inválido.",
      );
    }
    const revised = new Set(
      products
        .filter((p) => p.revision > 0)
        .flatMap((p) => p.variants.map((v) => v.id)),
    );
    if (
      (body.expectedAmount !== undefined ||
        quote.items.some((i) => i.contents.some((l) => revised.has(l.id)))) &&
      body.expectedAmount !== quote.amount
    )
      throw new StoreError(
        409,
        "El precio cambió. Recarga la página y revisa el total antes de confirmar.",
      );
    if (quote.amount < minimumDelivery * 100)
      throw new StoreError(400, "El mínimo por entrega es de $50.000.");
    if (!validDay(body.firstDay) || body.firstDay <= bogotaToday())
      throw new StoreError(400, "Selecciona una fecha de entrega futura.");
    if (!sandboxPaymentsEnabled())
      throw new StoreError(
        503,
        "El cobro con Wompi Sandbox aún no está configurado.",
      );
    const record = {
      id: body.id,
      customer: user.id,
      email: user.email,
      delivery,
      first_day: body.firstDay,
      items: snapshot(quote.items, options),
      amount: quote.amount,
      frequency: quote.frequency,
      method: body.method,
      acceptance: body.terms,
      personal_auth: body.personal,
    };
    const { data: inserted, error: insertError } = await db
      .from(boxes)
      .upsert(record, { onConflict: "id", ignoreDuplicates: true })
      .select("id");
    if (insertError) throw databaseError(insertError);
    const { data: owned } = await db
      .from(boxes)
      .select("id")
      .eq("id", body.id)
      .eq("customer", user.id)
      .maybeSingle()
      .throwOnError();
    if (!owned) throw new StoreError(409, "Referencia no disponible.");
    // Replaying checkout must never start a second cycle or retry a declined payment.
    if (inserted?.length) await chargeBox(db, body.id, true);
    return { id: body.id };
  });
}
function databaseError(error: { code: string; message: string }) {
  if (["PT400", "PT404", "PT409"].includes(error.code))
    return new StoreError(Number(error.code.slice(2)), error.message);
  return error;
}
export async function PATCH(request: Request) {
  return storefront(async () => {
    const db = storeDb(),
      user = await customer(request, db),
      body = await input(request);
    if (body.action === "delivery") {
      const { data, error } = await db.rpc("tajiri_test_change_address", {
        p_customer: user.id,
        p_delivery: deliveryFrom(user.user_metadata),
      });
      if (error) throw databaseError(error);
      return { message: data };
    }
    if (!uuid.test(body.id)) throw new StoreError(400, "Referencia inválida.");
    const { data: box } = await db
      .from(boxes)
      .select("id,items,amount,delivery,revision,changes,state,due_at,retry_at")
      .eq("id", body.id)
      .eq("customer", user.id)
      .maybeSingle()
      .throwOnError();
    if (!box) throw new StoreError(404, "Caja no encontrada.");
    if (["pause", "resume", "items", "cancel"].includes(body.action)) {
      let update: ReturnType<typeof editQuote> | undefined;
      if (body.action === "items") {
        const options = productOptions(await productCatalog(db));
        try {
          update = editQuote(
            box.id,
            body.contents,
            box.changes?.items ?? box.items,
            options,
          );
        } catch (e) {
          throw new StoreError(
            400,
            e instanceof Error ? e.message : "Selección inválida.",
          );
        }
        if (body.expectedAmount !== update.amount)
          throw new StoreError(
            409,
            "Revisa el total actualizado antes de confirmar.",
          );
      }
      if (!Number.isSafeInteger(body.revision))
        throw new StoreError(
          400,
          "Actualiza la suscripción antes de continuar.",
        );
      const { data, error } = await db.rpc("tajiri_test_change", {
        p_customer: user.id,
        p_box: box.id,
        p_action: body.action,
        p_data: update ?? {},
        p_revision: body.revision,
      });
      if (error) throw databaseError(error);
      return { message: data };
    }
    if (body.action === "pay") {
      if (
        box.amount < minimumDelivery * 100 ||
        !covered(box.delivery?.city || "")
      )
        throw new StoreError(
          400,
          "Revisa la cobertura y el mínimo por entrega antes de pagar.",
        );
      if (
        ["cancelled", "paused"].includes(box.state) ||
        box.retry_at === "infinity" ||
        new Date(box.due_at).getTime() > Date.now()
      )
        throw new StoreError(409, "Esta entrega no admite un nuevo cobro.");
      await chargeBox(db, box.id, true);
    } else if (body.action !== "refresh")
      throw new StoreError(400, "Acción inválida.");
    const { data: pending } = await db
      .from(charges)
      .select("id,processor_id")
      .eq("box", box.id)
      .eq("status", "PENDING")
      .maybeSingle()
      .throwOnError();
    const url = pending?.processor_id
      ? await refreshCharge(db, pending.id, pending.processor_id)
      : null;
    return { url };
  });
}
