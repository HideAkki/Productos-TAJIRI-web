import { isFrequency } from "./frequency.ts";
import { products } from "../products/products.ts";

type ProductSlug = (typeof products)[number]["slug"];
type Presentation = { price: number; oz?: number };
const presentations: Record<ProductSlug, Presentation[]> = {
  "chakula-cacao": [{ price: 12000 }],
  "chakula-cafe": [{ price: 12000 }],
  "imara-asili": [
    { oz: 16, price: 10000 },
    { oz: 9, price: 7000 },
  ],
  "yogurt-griego": [
    { oz: 16, price: 12000 },
    { oz: 9, price: 9000 },
  ],
  "yogurt-griego-bebible": [{ price: 12000 }],
  "su-kukayo": [{ price: 5000 }],
  "masa-arepas": [{ price: 5000 }],
  "sara-dulce": [{ price: 2000 }],
  leactiva: [{ price: 10000 }],
};
export type ProductVariant = { id: string; label: string; price: number };
export type CatalogProduct = {
  id: string;
  name: string;
  category: string;
  description: string;
  image: string;
  variants: ProductVariant[];
  archived: boolean;
  revision: number;
};
export const seedProducts: CatalogProduct[] = products.map((p) => ({
  id: p.slug,
  name: p.name,
  category: p.category,
  description: p.description,
  image: "/images/products/" + p.image,
  archived: false,
  revision: 0,
  variants: presentations[p.slug].map(({ oz, price }) => ({
    id: oz ? p.slug + "-" + oz + "oz" : p.slug,
    label: oz ? oz + " oz" : "",
    price,
  })),
}));
export function productOptions(catalog: CatalogProduct[]) {
  return catalog.flatMap((p) => {
    const original = products.find((item) => item.slug === p.id);
    return p.variants.map((variant) => ({
      id: variant.id,
      slug: p.id,
      title: p.name,
      name: variant.label ? p.name + " · " + variant.label : p.name,
      label: variant.label,
      price: variant.price,
      archived: p.archived,
      category: p.category,
      description: p.description,
      image: p.image,
      tone: original?.tone ?? "peach",
      motion: original?.motion,
      campaign: !!original,
    }));
  });
}
export const storeProducts = productOptions(seedProducts);
export const catalogProducts = products.map((p) => productFor(p.slug));
export type StoreProduct = (typeof storeProducts)[number];
export type Line = { id: string; quantity: number };
export type StorePackage = { id: string; name: string; contents: Line[] };
export type CatalogPackage = StorePackage & { revision: number };
export type CartItem = StorePackage & {
  price: number;
  quantity: number;
  kind: "package";
};
const one = (id: string) => ({ id, quantity: 1 });
export const storePackages: StorePackage[] = [
  {
    id: "duo-chakula",
    name: "Chakula Café y Cacao",
    contents: ["chakula-cafe", "chakula-cacao"].map(one),
  },
  {
    id: "seleccion-imara",
    name: "Imara Asili con Su-Kukayo",
    contents: ["yogurt-griego-16oz", "imara-asili-16oz", "su-kukayo"].map(one),
  },
  {
    id: "maiz-botanicas",
    name: "Maíz y botánicas",
    contents: ["masa-arepas", "sara-dulce", "leactiva"].map(one),
  },
];
const format = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});
export const money = (cop: number) => format.format(cop);
// Recipes saved before sizes existed use the default 16 oz presentation.
export function findProduct(id: string, options = storeProducts) {
  return options.find((p) => p.id === id || p.slug === id);
}
export function productFor(id: string, options = storeProducts) {
  const product = findProduct(id, options);
  if (!product) throw new Error("Producto desconocido.");
  return product;
}
function lines(value: unknown, resolveId = (id: string) => id): Line[] {
  if (!Array.isArray(value)) throw new Error("Selección inválida.");
  const seen = new Set<string>();
  return value.map((line) => {
    if (
      typeof line?.id !== "string" ||
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1
    )
      throw new Error("Revisa las cantidades.");
    const id = resolveId(line.id);
    if (seen.has(id)) throw new Error("Producto o paquete repetido.");
    seen.add(id);
    return { id, quantity: line.quantity };
  });
}
export function packageContents(value: unknown, options = storeProducts) {
  const result = lines(value, (id) => {
    const p = productFor(id, options);
    if (p.archived) throw Error("Este paquete incluye un producto retirado.");
    return p.id;
  });
  if (!result.length) throw new Error("Selecciona al menos un producto.");
  priceOf(result, options);
  return result;
}
export function priceOf(contents: Line[], options = storeProducts) {
  const total = contents.reduce(
    (sum, l) => sum + productFor(l.id, options).price * l.quantity,
    0,
  );
  if (!Number.isSafeInteger(total * 100))
    throw new Error("Cantidad demasiado grande.");
  return total;
}
export function resolveCart(
  value: unknown,
  privatePackages: StorePackage[] = [],
  catalog: StorePackage[] = storePackages,
  options = storeProducts,
): CartItem[] {
  return lines(value).map((line) => {
    const pack = [...catalog, ...privatePackages].find((p) => p.id === line.id);
    if (!pack)
      throw new Error("Este paquete no está disponible en tu carrito.");
    return {
      ...pack,
      contents: packageContents(pack.contents, options),
      kind: "package",
      quantity: line.quantity,
      price: priceOf(pack.contents, options),
    };
  });
}
export function quoteBox(
  value: unknown,
  frequency: unknown,
  privatePackages: StorePackage[] = [],
  catalog: StorePackage[] = storePackages,
  options = storeProducts,
) {
  const items = resolveCart(value, privatePackages, catalog, options);
  if (!items.length || !isFrequency(frequency))
    throw new Error("Selecciona paquetes y frecuencia.");
  const amount = items.reduce(
    (sum, item) => sum + item.price * item.quantity * 100,
    0,
  );
  if (!Number.isSafeInteger(amount))
    throw new Error("Importe demasiado grande.");
  return { items, frequency, amount };
}

export function availablePack(pack: StorePackage, options: StoreProduct[]) {
  return pack.contents.every((line) => {
    const product = findProduct(line.id, options);
    return product && !product.archived;
  });
}
