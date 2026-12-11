import {
  storeDb,
  customer,
  storefront,
  input,
  StoreError,
  uuid,
} from "@/lib/store/server";
import { productCatalog } from "@/lib/store/products";
import { packageContents, productOptions } from "@/components/store/store-data";

export function GET(request: Request) {
  return storefront(async () => {
    const db = storeDb(),
      user = await customer(request, db);
    const { data } = await db
      .from("tajiri_test_packages")
      .select("id,name,contents")
      .eq("customer", user.id)
      .order("created_at", { ascending: false })
      .throwOnError();
    return { packages: data };
  });
}
export function POST(request: Request) {
  return storefront(async () => {
    const db = storeDb(),
      user = await customer(request, db),
      body = await input(request);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 80)
      throw new StoreError(400, "Escribe un nombre de hasta 80 caracteres.");
    const options = productOptions(await productCatalog(db));
    let contents;
    try {
      contents = packageContents(body.contents, options);
    } catch {
      throw new StoreError(400, "Revisa los productos y sus cantidades.");
    }
    const id = body.id ?? crypto.randomUUID();
    if (typeof id !== "string" || !uuid.test(id))
      throw new StoreError(400, "Referencia de paquete inválida.");
    const table = db.from("tajiri_test_packages");
    const { error } = await table.insert({
      id,
      customer: user.id,
      name,
      contents,
    });
    if (error && error.code !== "23505") throw error;
    const { data: pack } = await table
      .select("id,name,contents")
      .eq("customer", user.id)
      .eq("id", id)
      .maybeSingle()
      .throwOnError();
    if (
      !pack ||
      pack.name !== name ||
      pack.contents.length !== contents.length ||
      !contents.every(
        (line, index) =>
          pack.contents[index].id === line.id &&
          pack.contents[index].quantity === line.quantity,
      )
    )
      throw new StoreError(409, "Referencia de paquete no disponible.");
    return { pack };
  });
}
