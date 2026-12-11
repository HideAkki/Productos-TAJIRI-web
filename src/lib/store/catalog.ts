import "server-only";
import {
  storePackages,
  type CatalogPackage,
} from "@/components/store/store-data";
import { StoreError, storeDb } from "./server";

export const catalogTable = "tajiri_test_catalog_packages";
type Row = CatalogPackage & { archived: boolean };
export function missingCatalog(code: string) {
  return code === "PGRST205" || code === "42P01";
}
export async function catalog(
  db: ReturnType<typeof storeDb>,
): Promise<CatalogPackage[]> {
  const packs = new Map(
    storePackages.map((p) => [p.id, { ...p, revision: 0 }]),
  );
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db
      .from(catalogTable)
      .select("id,name,contents,revision,archived")
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error) {
      if (missingCatalog(error.code)) break;
      throw new StoreError(503, "No se pudo cargar el catálogo de paquetes.");
    }
    for (const { archived, ...row } of data as Row[]) {
      if (archived) packs.delete(row.id);
      else packs.set(row.id, row);
    }
    if (data.length < pageSize) break;
  }
  return [...packs.values()];
}
