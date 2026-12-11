"use client";
import { useState, type FormEvent } from "react";
import { money, type StoreProduct } from "./store-data";
import {
  agreedOptions,
  quantities,
  type SubscriptionItem,
} from "./subscription-items";
import { minimumDelivery } from "./fulfillment";
import { storeRequest, message } from "./account";
export default function SubscriptionEditor({
  id,
  revision,
  items,
  options,
  onSaved,
}: {
  id: string;
  revision: number;
  items: SubscriptionItem[];
  options: StoreProduct[];
  onSaved: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false),
    [counts, setCounts] = useState(() => quantities(items, options)),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  const choices = agreedOptions(items, options).filter((p) => !p.archived);
  const total = choices.reduce(
    (sum, p) => sum + p.price * (counts.get(p.id) || 0),
    0,
  );
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const result = await storeRequest("cobro", "PATCH", {
        action: "items",
        id,
        revision,
        contents: choices
          .filter((p) => counts.get(p.id))
          .map((p) => ({ id: p.id, quantity: counts.get(p.id) })),
        expectedAmount: total * 100,
      });
      await onSaved(result.message);
      setOpen(false);
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (!open)
    return (
      <button
        className="store-secondary-button"
        disabled={!options.length}
        onClick={() => setOpen(true)}
      >
        Editar productos y cantidades
      </button>
    );
  return (
    <form onSubmit={save} className="store-fields">
      <h4>Productos por entrega</h4>
      {choices.map((p) => (
        <label key={p.id}>
          {p.name} · {money(p.price)} por unidad
          <input
            type="number"
            min={0}
            step={1}
            placeholder="0"
            value={counts.get(p.id) || ""}
            onChange={(e) =>
              setCounts(new Map(counts).set(p.id, e.target.valueAsNumber || 0))
            }
          />
        </label>
      ))}
      <strong>Total con domicilio incluido · {money(total)}</strong>
      {total < minimumDelivery && (
        <p>Te faltan {money(minimumDelivery - total)} para el mínimo.</p>
      )}
      <button
        className="store-primary-button"
        disabled={busy || total < minimumDelivery}
      >
        Confirmar nuevo total
      </button>
      <button
        type="button"
        className="store-secondary-button"
        disabled={busy}
        onClick={() => {
          setCounts(quantities(items, options));
          setOpen(false);
        }}
      >
        Descartar
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
