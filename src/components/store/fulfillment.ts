export const minimumDelivery = 50000;
export const municipalities = [
  "Bucaramanga",
  "Floridablanca",
  "Girón",
  "Piedecuesta",
];
export function covered(city: string) {
  const normalize = (s: string) =>
    s
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return municipalities.some((name) => normalize(name) === normalize(city));
}
export function bogotaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
export function dayLabel(day: string) {
  return new Date(day + "T12:00:00Z").toLocaleDateString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "long",
  });
}
