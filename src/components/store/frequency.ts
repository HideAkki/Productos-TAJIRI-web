export const frequencies = {
  weekly: { label: "Semanal", interval: "cada 7 días" },
  fortnightly: { label: "Quincenal", interval: "cada 15 días" },
  monthly: { label: "Mensual", interval: "cada mes" },
} as const;
export type Frequency = keyof typeof frequencies;

export function isFrequency(value: unknown): value is Frequency {
  return typeof value === "string" && Object.hasOwn(frequencies, value);
}

export function selectedFrequency(value: string | null): Frequency {
  return isFrequency(value) ? value : "monthly";
}

export function frequencyLabel(subscription: {
  frequency?: Frequency | null;
  months?: number | null;
}) {
  if (isFrequency(subscription.frequency))
    return frequencies[subscription.frequency].label;
  return subscription.months === 2 ? "Bimestral" : "Mensual";
}
