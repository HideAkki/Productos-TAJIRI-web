import {
  seedProducts,
  type CatalogProduct,
} from "@/components/store/store-data";
import { missingCatalog } from "@/lib/store/catalog";
import { productDetails, productTable } from "@/lib/store/products";
import {
  admin,
  input,
  StoreError,
  storeDb,
  storefront,
  uuid,
} from "@/lib/store/server";

async function manage(request: Request) {
  return storefront(async () => {
    const db = storeDb();
    await admin(request, db);
    const body = await input(request);
    const seed = seedProducts.find((p) => p.id === body.id);
    const creating = request.method === "POST";
    if (
      typeof body.id !== "string" ||
      (!seed &&
        !(body.id.startsWith("producto-") && uuid.test(body.id.slice(9))))
    )
      throw new StoreError(400, "Referencia de producto inválida.");
    if (
      !Number.isSafeInteger(body.revision) ||
      body.revision < 0 ||
      (creating && (seed || body.revision !== 0)) ||
      (!creating && !seed && !body.revision)
    )
      throw new StoreError(400, "Versión de producto inválida.");
    const table = db.from(productTable);
    const migration =
      "Ejecuta supabase/store-admin-products.sql para habilitar la gestión de productos.";
    const conflict =
      "Este producto ya cambió. Actualiza el catálogo antes de continuar.";
    let previous: CatalogProduct | undefined = seed;
    if (body.revision) {
      const { data, error } = await table
        .select("variants")
        .eq("id", body.id)
        .eq("revision", body.revision)
        .maybeSingle();
      if (error && missingCatalog(error.code))
        throw new StoreError(503, migration);
      if (error) throw error;
      if (!data) throw new StoreError(409, conflict);
      previous = data as CatalogProduct;
    }
    const values = {
      ...productDetails(body, body.id, previous),
      revision: body.revision + 1,
    };
    const write =
      body.revision === 0
        ? table.insert({ ...values, id: body.id })
        : table.update(values).eq("id", body.id).eq("revision", body.revision);
    const { data, error } = await write.select("id").maybeSingle();
    if (error && missingCatalog(error.code))
      throw new StoreError(503, migration);
    if (error && error.code !== "23505") throw error;
    if (!data) throw new StoreError(409, conflict);
    return { id: data.id };
  });
}
export const POST = manage;
export const PATCH = manage;
