import { contracts } from "@/lib/store/wompi";
import { storefront, customer, storeDb } from "@/lib/store/server";

export async function GET(request: Request) {
  return storefront(async () => {
    await customer(request, storeDb());
    return contracts();
  });
}
