import {
  packageContents,
  findProduct,
  productFor,
  type CartItem,
  type StoreProduct,
  type Line,
} from "./store-data.ts";
import { minimumDelivery } from "./fulfillment.ts";
export type PricedLine = Line & { unitPrice?: number; name?: string };
export type SubscriptionItem = Omit<CartItem, "contents"> & {
  contents: PricedLine[];
};
export function quantities(items: SubscriptionItem[], options: StoreProduct[]) {
  const totals = new Map<string, number>();
  for (const item of items)
    for (const l of item.contents ?? []) {
      const id = findProduct(l.id, options)?.id ?? l.id;
      totals.set(id, (totals.get(id) || 0) + l.quantity * item.quantity);
    }
  return totals;
}
export function agreedOptions(
  items: SubscriptionItem[],
  options: StoreProduct[],
) {
  const prices = new Map<string, number>();
  for (const item of items)
    for (const l of item.contents ?? [])
      if (l.unitPrice !== undefined)
        prices.set(findProduct(l.id, options)?.id ?? l.id, l.unitPrice);
  return options.map((p) => ({
    ...p,
    price: prices.get(p.id) ?? p.price,
    archived: p.archived && !prices.has(p.id),
  }));
}
export function snapshot(
  items: CartItem[],
  options: StoreProduct[],
): SubscriptionItem[] {
  return items.map((item) => ({
    ...item,
    contents: item.contents.map((line) => {
      const product = productFor(line.id, options);
      return { ...line, name: product.name, unitPrice: product.price };
    }),
  }));
}
export function editQuote(
  id: string,
  raw: unknown,
  current: SubscriptionItem[],
  catalog: StoreProduct[],
) {
  const options = agreedOptions(current, catalog),
    contents = packageContents(raw, options);
  const price = contents.reduce(
    (n, l) => n + productFor(l.id, options).price * l.quantity,
    0,
  );
  if (price < minimumDelivery)
    throw Error("El mínimo por entrega es de $50.000.");
  return {
    items: snapshot(
      [
        {
          id,
          name: "Selección personalizada",
          quantity: 1,
          kind: "package",
          contents,
          price,
        },
      ],
      options,
    ),
    amount: price * 100,
  };
}
