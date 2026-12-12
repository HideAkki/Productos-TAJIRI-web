import { admin, storeDb, storefront, StoreError } from "@/lib/store/server";
import { commercialReport, productionReport } from "@/lib/store/reports";
import { validDay } from "@/components/store/fulfillment";

export function GET(request: Request) {
  return storefront(async () => {
    const db = storeDb();
    await admin(request, db);
    const query = new URL(request.url).searchParams;
    const day = query.get("fecha");
    if (day === null) return commercialReport(db, Number(query.get("dias")));
    if (!validDay(day))
      throw new StoreError(400, "Fecha de producción inválida.");
    return productionReport(db, day);
  });
}
