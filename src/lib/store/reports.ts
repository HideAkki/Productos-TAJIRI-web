import "server-only";
import { bogotaToday } from "@/components/store/fulfillment";
import { findProduct } from "@/components/store/store-data";
import type { SubscriptionItem } from "@/components/store/subscription-items";
import { StoreError, type storeDb } from "./server";

type Db = ReturnType<typeof storeDb>;
type Source = { id: string; state: string; items: SubscriptionItem[] };
type Sale = { id: string; amount: number; created_at: string; method: string };
type ProductCount = {
  id: string;
  name: string;
  pending: number;
  preparing: number;
  forecast: number;
};

async function pages<T extends { id: string }>(
  read: (after: string | undefined) => Promise<T[]>,
) {
  const rows: T[] = [];
  let after: string | undefined;
  while (true) {
    const page = await read(after);
    if (!page.length) return rows;
    rows.push(...page);
    after = page.at(-1)!.id;
    if (page.length < 500) return rows;
  }
}

function shift(day: string, days: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function commercialReport(db: Db, period: number) {
  if (![7, 30, 90].includes(period))
    throw new StoreError(400, "Periodo inválido.");
  const today = bogotaToday();
  const start = shift(today, 1 - period);
  const previous = shift(start, -period);
  const [orders, boxes] = await Promise.all([
    pages<Sale>(async (after) => {
      let query = db
        .from("tajiri_test_orders")
        .select("id,amount,created_at,method")
        .gte("created_at", previous + "T00:00:00-05:00")
        .lt("created_at", shift(today, 1) + "T00:00:00-05:00");
      if (after) query = query.gt("id", after);
      return (await query.order("id").limit(500).throwOnError()).data;
    }),
    pages<{ id: string; state: string }>(async (after) => {
      let query = db.from("tajiri_test_boxes").select("id,state");
      if (after) query = query.gt("id", after);
      return (await query.order("id").limit(500).throwOnError()).data;
    }),
  ]);
  const daily = Array.from({ length: period }, (_, i) => ({
    day: shift(start, i),
    amount: 0,
    orders: 0,
  }));
  const byDay = new Map(daily.map((row) => [row.day, row]));
  const calendar = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  let amount = 0,
    priorAmount = 0,
    count = 0,
    priorCount = 0,
    card = 0;
  for (const order of orders) {
    const row = byDay.get(calendar.format(new Date(order.created_at)));
    if (!row) {
      priorAmount += order.amount;
      priorCount++;
      continue;
    }
    row.amount += order.amount;
    row.orders++;
    count++;
    amount += order.amount;
    if (order.method === "card") card += order.amount;
  }
  const subscriptions = {
    active: 0,
    paused: 0,
    cancelled: 0,
    pending: 0,
    failed: 0,
  };
  for (const box of boxes) {
    if (Object.hasOwn(subscriptions, box.state))
      subscriptions[box.state as keyof typeof subscriptions]++;
  }
  return { daily, amount, priorAmount, count, priorCount, card, subscriptions };
}

export async function productionReport(db: Db, day: string) {
  const [orders, upcoming] = await Promise.all([
    pages<Source & { box: string }>(async (after) => {
      let query = db
        .from("tajiri_test_orders")
        .select("id,box,state,items")
        .eq("delivery_day", day)
        .in("state", ["pending", "preparing"]);
      if (after) query = query.gt("id", after);
      return (await query.order("id").limit(500).throwOnError()).data;
    }),
    pages<Source>(async (after) => {
      let query = db
        .from("tajiri_test_boxes")
        .select("id,state,items")
        .eq("delivery_day", day)
        .eq("state", "active");
      if (after) query = query.gt("id", after);
      return (await query.order("id").limit(500).throwOnError()).data;
    }),
  ]);
  // A renewal can settle between the two reads. Count the paid order first.
  const paid = new Set(orders.map((order) => order.box));
  const renewals = upcoming.filter((box) => !paid.has(box.id));
  const rows = new Map<string, ProductCount>();
  let incomplete = 0;
  for (const source of [...orders, ...renewals]) {
    const column =
      source.state === "active"
        ? "forecast"
        : source.state === "pending"
          ? "pending"
          : "preparing";
    if (
      !source.items.length ||
      source.items.some((item) => !item.contents?.length)
    )
      incomplete++;
    for (const item of source.items) {
      for (const line of item.contents ?? []) {
        const original = findProduct(line.id);
        const id = original?.id ?? line.id;
        const row = rows.get(id) ?? {
          id,
          name: line.name || original?.name || id,
          pending: 0,
          preparing: 0,
          forecast: 0,
        };
        row[column] += item.quantity * line.quantity;
        rows.set(id, row);
      }
    }
  }
  const products = [...rows.values()].sort(
    (a, b) => b.pending - a.pending || a.name.localeCompare(b.name, "es"),
  );
  return {
    day,
    orders: orders.length,
    renewals: renewals.length,
    products,
    incomplete,
  };
}
