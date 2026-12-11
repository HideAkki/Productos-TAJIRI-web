import { connection } from "next/server";
import {
  admin,
  input,
  storeDb,
  StoreError,
  storefront,
} from "@/lib/store/server";
import { bogotaToday, validDay } from "@/components/store/fulfillment";
const table = "tajiri_test_delivery_days";
export async function GET() {
  await connection();
  return storefront(async () => {
    const { data, error } = await storeDb()
      .from(table)
      .select("day")
      .gt("day", bogotaToday())
      .order("day");
    if (error)
      throw new StoreError(
        503,
        "El calendario de entregas aún no está disponible.",
      );
    return { days: data.map((row) => row.day) };
  });
}
async function manage(request: Request) {
  return storefront(async () => {
    const db = storeDb();
    await admin(request, db);
    const { day } = await input(request);
    if (!validDay(day) || day <= bogotaToday())
      throw new StoreError(400, "Elige una fecha futura.");
    const { error } =
      request.method === "POST"
        ? await db.from(table).upsert({ day })
        : await db.from(table).delete().eq("day", day);
    if (error)
      throw new StoreError(
        503,
        "No se pudo guardar el calendario. Verifica la migración de entregas.",
      );
    return { day };
  });
}
export const POST = manage,
  DELETE = manage;
