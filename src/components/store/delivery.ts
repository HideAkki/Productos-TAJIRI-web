export const deliveryFields = [
  { name: "name", label: "Nombre completo", autoComplete: "name" },
  { name: "phone", label: "Teléfono de contacto", autoComplete: "tel" },
  { name: "city", label: "Ciudad o municipio", autoComplete: "address-level2" },
  {
    name: "address",
    label: "Dirección de entrega",
    autoComplete: "street-address",
  },
] as const;

export type Delivery = Record<(typeof deliveryFields)[number]["name"], string>;

export function readDelivery(input: Record<string, unknown>): Delivery | null {
  const data = {} as Delivery;
  for (const { name } of deliveryFields) {
    const value = input[name];
    if (typeof value !== "string" || !value.trim() || value.length > 200)
      return null;
    data[name] = value.trim();
  }
  if (
    data.phone.length > 30 ||
    !/^\+?[\d\s().-]+$/.test(data.phone) ||
    !/^\d{7,15}$/.test(data.phone.replace(/\D/g, ""))
  )
    return null;
  return data;
}

export function deliveryFromForm(form: FormData) {
  const delivery = readDelivery(Object.fromEntries(form));
  if (!delivery)
    throw new Error(
      "Completa los datos de entrega e ingresa un teléfono de 7 a 15 dígitos.",
    );
  return delivery;
}
