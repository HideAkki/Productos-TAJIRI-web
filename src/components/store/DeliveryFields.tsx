"use client";
import { useState } from "react";
import { covered, municipalities } from "./fulfillment";
import { deliveryFields } from "./delivery";

export default function DeliveryFields({
  values = {},
}: {
  values?: Record<string, unknown>;
}) {
  const [city, setCity] = useState(String(values.city || ""));
  return (
    <div className="delivery-fields">
      {deliveryFields.map(({ name, label, autoComplete }) => (
        <label key={name}>
          {label}
          <input
            name={name}
            list={name === "city" ? "delivery-municipalities" : undefined}
            onChange={
              name === "city" ? (e) => setCity(e.target.value) : undefined
            }
            required
            type={name === "phone" ? "tel" : "text"}
            autoComplete={autoComplete}
            maxLength={name === "phone" ? 30 : 200}
            defaultValue={typeof values[name] === "string" ? values[name] : ""}
          />
        </label>
      ))}
      <datalist id="delivery-municipalities">
        {municipalities.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      {city && (
        <p role="status">
          {covered(city)
            ? "Tu municipio tiene cobertura."
            : "Tu municipio está fuera de la cobertura de entrega."}
        </p>
      )}
    </div>
  );
}
