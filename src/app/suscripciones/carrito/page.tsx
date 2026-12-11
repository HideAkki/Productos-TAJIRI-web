import { redirect } from "next/navigation";
export default function PreviousCart() {
  redirect("/suscripciones/paquetes?carrito=1");
}
