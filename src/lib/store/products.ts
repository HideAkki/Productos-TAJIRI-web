import "server-only";
import {
  seedProducts,
  type CatalogProduct,
  type ProductVariant,
} from "@/components/store/store-data";
import { missingCatalog } from "./catalog";
import { StoreError, storeDb } from "./server";

export const productTable = "tajiri_test_catalog_products";
export async function productCatalog(db: ReturnType<typeof storeDb>) {
  const records = new Map(seedProducts.map((p) => [p.id, p]));
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db
      .from(productTable)
      .select("id,name,category,description,image,variants,revision,archived")
      .order("id")
      .range(offset, offset + 499);
    if (error) {
      if (missingCatalog(error.code)) break;
      throw new StoreError(503, "No se pudo cargar el catálogo de productos.");
    }
    for (const row of data as CatalogProduct[]) records.set(row.id, row);
    if (data.length < 500) break;
  }
  return [...records.values()];
}

function field(value: unknown, max: number, message: string) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new StoreError(400, message);
  return value.trim();
}

export function productDetails(
  body: Record<string, unknown>,
  id: string,
  previous?: CatalogProduct,
) {
  const name = field(body.name, 80, "Revisa el nombre del producto.");
  const category = field(body.category, 60, "Indica la categoría.");
  const description = field(
    body.description,
    1000,
    "Escribe una descripción de hasta 1000 caracteres.",
  );
  const image = field(body.image, 2048, "Indica una imagen del producto.");
  if (
    !seedProducts.some((p) => p.image === image) &&
    !(
      image.startsWith("https://") &&
      URL.canParse(image) &&
      !new URL(image).username &&
      !new URL(image).password
    )
  )
    throw new StoreError(
      400,
      "Selecciona una foto del catálogo o indica una URL HTTPS.",
    );
  if (typeof body.archived !== "boolean")
    throw new StoreError(400, "Estado de producto inválido.");
  if (
    !Array.isArray(body.variants) ||
    body.variants.length < (previous?.variants.length || 1) ||
    body.variants.length > 20
  )
    throw new StoreError(400, "Revisa las presentaciones del producto.");
  const labels = new Set<string>();
  const variants: ProductVariant[] = body.variants.map((v, i) => {
    const variantId = previous?.variants[i]?.id ?? id + "-v" + (i + 1);
    if (
      !v ||
      v.id !== variantId ||
      typeof v.label !== "string" ||
      v.label.trim().length > 60 ||
      !Number.isSafeInteger(v.price) ||
      v.price < 1 ||
      v.price > 99999999
    )
      throw new StoreError(
        400,
        "Revisa las presentaciones y sus precios en COP.",
      );
    const label = v.label.trim();
    if (labels.has(label.toLocaleLowerCase("es")))
      throw new StoreError(
        400,
        "Las presentaciones deben tener nombres distintos.",
      );
    labels.add(label.toLocaleLowerCase("es"));
    return { id: variantId, label, price: v.price };
  });
  return {
    name,
    category,
    description,
    image,
    archived: body.archived,
    variants,
  };
}
