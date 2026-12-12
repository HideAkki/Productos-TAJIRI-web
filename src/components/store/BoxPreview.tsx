"use client";
import Image from "next/image";
import { Check, Minus, Plus, PackageOpen } from "lucide-react";
import { subscriptionIdentity } from "@/lib/store/identity";
import { minimumDelivery } from "./fulfillment";
import { money, priceOf, productFor, type StoreProduct } from "./store-data";
import { adjust, useWorkspace } from "./Workspace";

function suggestions(
  options: StoreProduct[],
  selected: Set<string>,
  gap: number,
) {
  const available = options.filter((p) => !p.archived);
  // Prefer exact matches, then the least extra spend. When the gap is
  // larger than any unit, show products that make the most progress.
  const rank = (price: number) =>
    price >= gap ? price - gap : Number.MAX_SAFE_INTEGER;
  const sorted = available.sort(
    (a, b) =>
      rank(a.price) - rank(b.price) ||
      b.price - a.price ||
      Number(selected.has(a.slug)) - Number(selected.has(b.slug)),
  );
  const seen = new Set<string>();
  return sorted
    .filter((p) => {
      if (seen.has(p.slug)) return false;
      seen.add(p.slug);
      return true;
    })
    .slice(0, 3);
}

function Thumbnail({ product }: { product: StoreProduct }) {
  return (
    <Image
      src={product.image}
      alt=""
      width={100}
      height={100}
      unoptimized={product.image.startsWith("https://")}
    />
  );
}

export default function BoxPreview() {
  const { draft, options, items, setDraft } = useWorkspace();
  const lines = draft.contents.map((line) => ({
    ...line,
    product: productFor(line.id, options),
  }));
  const subtotal = priceOf(lines, options);
  const cart = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const total = cart + subtotal;
  const gap = Math.max(minimumDelivery - total, 0);
  const units = lines.reduce((sum, l) => sum + l.quantity, 0);
  const recommended =
    gap && units
      ? suggestions(options, new Set(lines.map((l) => l.product.slug)), gap)
      : [];
  function change(product: StoreProduct, delta: number) {
    const quantity = lines.find((l) => l.id === product.id)?.quantity ?? 0;
    setDraft({
      ...draft,
      contents: adjust(draft.contents, product.id, quantity + delta),
    });
  }
  return (
    <>
      <div className="box-heading">
        <h2>Tu caja</h2>
        <span>
          {units} {units === 1 ? "unidad" : "unidades"}
        </span>
      </div>
      <div className="box-tray" aria-hidden="true">
        <div className="box-slots">
          {lines.map(({ id, quantity, product }) => (
            <div key={id} className="box-slot">
              <Thumbnail product={product} />
              <span>
                {product.label ? product.label + " · " : ""}×{quantity}
              </span>
            </div>
          ))}
          {!units && <PackageOpen size={36} strokeWidth={1.3} />}
        </div>
        <div className="box-front">{subscriptionIdentity}</div>
      </div>
      <div className="box-progress" role="status">
        <div>
          <span>Tu paquete</span>
          <strong>{money(subtotal)}</strong>
        </div>
        {cart > 0 && (
          <div>
            Con tu carrito <strong>{money(total)}</strong>
          </div>
        )}
        <progress
          className="delivery-progress"
          aria-label="Mínimo por entrega"
          max={minimumDelivery}
          value={Math.min(total, minimumDelivery)}
        />
        <p>
          {gap ? (
            <>
              Te faltan <strong>{money(gap)}</strong> para los{" "}
              {money(minimumDelivery)} por entrega.
            </>
          ) : (
            <>
              <Check size={16} /> Mínimo por entrega alcanzado.
            </>
          )}
        </p>
      </div>
      {units > 0 && (
        <ul className="box-lines">
          {lines.map(({ id, quantity, product }) => (
            <li key={id}>
              <span>
                {product.name}
                <small>{money(product.price * quantity)}</small>
              </span>
              <div className="stepper">
                <button
                  aria-label={"Restar una unidad de " + product.name}
                  onClick={() => change(product, -1)}
                >
                  <Minus size={14} />
                </button>
                <span>{quantity}</span>
                <button
                  aria-label={"Añadir una unidad de " + product.name}
                  onClick={() => change(product, 1)}
                >
                  <Plus size={14} />
                </button>
                {quantity > 1 && (
                  <button
                    aria-label={"Quitar todas las unidades de " + product.name}
                    onClick={() => change(product, -quantity)}
                  >
                    ×
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {recommended.length > 0 && (
        <section className="box-suggestions">
          <h3>
            {recommended[0].price >= gap
              ? "Completa tu entrega"
              : "Para combinar"}
          </h3>
          {recommended.map((p) => (
            <button
              key={p.id}
              onClick={() => change(p, 1)}
              aria-label={"Incluir " + p.name + " por " + money(p.price)}
            >
              <Thumbnail product={p} />
              <span>
                {p.name}
                <small>
                  + {money(p.price)}
                  {p.price === gap && " · Justo el mínimo"}
                </small>
              </span>
              <Plus size={17} />
            </button>
          ))}
        </section>
      )}
    </>
  );
}
