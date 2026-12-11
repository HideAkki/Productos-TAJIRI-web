import { Suspense } from "react";
import Checkout from "@/components/store/Checkout";
import { sandboxPaymentsEnabled } from "@/lib/store/wompi";

export const metadata = { title: "Pago" };
export default function PaymentPage() {
  return (
    <Suspense fallback={<p role="status">Cargando el pago…</p>}>
      <Checkout gateway={sandboxPaymentsEnabled()} />
    </Suspense>
  );
}
