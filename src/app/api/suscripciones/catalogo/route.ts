import { productCatalog } from "@/lib/store/products";
import { connection } from "next/server";
import {
  admin,
  input,
  StoreError,
  storeDb,
  storefront,
  uuid,
} from "@/lib/store/server";
import { catalog, catalogTable, missingCatalog } from "@/lib/store/catalog";
import {
  packageContents,
  storePackages,
  seedProducts,
  productOptions,
} from "@/components/store/store-data";

export async function GET() {
  await connection();
  return storefront(async () => {
    if (
      process.env.TAJIRI_STORE_MODE !== "sandbox" ||
      !process.env.STORE_SUPABASE_SECRET_KEY
    )
      return {
        products: seedProducts,
        packages: storePackages.map((p) => ({ ...p, revision: 0 })),
      };
    const db = storeDb();
    const [packages, products] = await Promise.all([
      catalog(db),
      productCatalog(db),
    ]);
    return { packages, products };
  });
}

async function manage(request: Request) {
  return storefront(async () => {
    const db = storeDb();
    await admin(request, db);
    const body = await input(request);
    const seed = storePackages.find((p) => p.id === body.id);
    const creating = request.method === "POST";
    const removing = request.method === "DELETE";
    if (
      typeof body.id !== "string" ||
      (!seed && !(body.id.startsWith("casa-") && uuid.test(body.id.slice(5))))
    )
      throw new StoreError(400, "Referencia de paquete inválida.");
    if (
      !Number.isSafeInteger(body.revision) ||
      body.revision < 0 ||
      (creating && (seed || body.revision !== 0)) ||
      (!creating && !seed && !body.revision)
    )
      throw new StoreError(400, "Versión de paquete inválida.");

    let recipe;
    if (!removing) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 80)
        throw new StoreError(400, "Escribe un nombre de hasta 80 caracteres.");
      const options = productOptions(await productCatalog(db));
      try {
        recipe = { name, contents: packageContents(body.contents, options) };
      } catch {
        throw new StoreError(
          400,
          "Selecciona productos del catálogo con cantidades enteras positivas.",
        );
      }
    }
    const change = {
      ...recipe,
      archived: removing,
      revision: body.revision + 1,
    };
    const table = db.from(catalogTable);
    const operation =
      body.revision === 0
        ? table.insert({ ...seed, ...change, id: body.id })
        : table
            .update(change)
            .eq("id", body.id)
            .eq("revision", body.revision)
            .eq("archived", false);
    const { data, error } = await operation
      .select("id,name,contents,revision")
      .maybeSingle();
    if (error && missingCatalog(error.code))
      throw new StoreError(
        503,
        "Ejecuta supabase/store-admin-packages.sql para habilitar la gestión de paquetes.",
      );
    if (error && error.code !== "23505") throw error;
    if (!data)
      throw new StoreError(
        409,
        "Este paquete ya cambió. Actualiza el catálogo antes de continuar.",
      );
    return { pack: removing ? null : data };
  });
}
export const POST = manage;
export const PATCH = manage;
export const DELETE = manage;
