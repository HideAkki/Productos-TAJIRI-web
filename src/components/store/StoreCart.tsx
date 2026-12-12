"use client";

import { minimumDelivery } from "./fulfillment";
import Link from "next/link";
import { useState } from "react";
import { money, type CartItem } from "./store-data";
import { useWorkspace } from "./Workspace";
import { frequencies, selectedFrequency } from "./frequency";
import { message } from "./account";

export default function StoreCart() {
  const { ready, items, setCart, personalReady, preferences, setPreferences } =
    useWorkspace();
  const { frequency, payment } = preferences;
  function choose(next: typeof preferences) {
    setPreferences(next);
    if (window.location.pathname === "/suscripciones/pago") {
      const url = new URL(window.location.href);
      url.searchParams.set("frecuencia", next.frequency);
      url.searchParams.set("metodo", next.payment);
      window.history.replaceState(null, "", url);
    }
  }
  const [status, setStatus] = useState("");
  const total = items.reduce((n, i) => n + i.quantity * i.price, 0);
  function save(next: CartItem[]) {
    try {
      setCart(next);
      setStatus("");
    } catch (e) {
      setStatus(message(e));
    }
  }
  return (
    <section className="store-cart-page">
      <h2 id="cart-title">Tu carrito</h2>
      {!ready || !personalReady ? (
        <p>Cargando paquetes…</p>
      ) : items.length === 0 ? (
        <div className="store-empty">
          <p>Tu carrito está vacío.</p>
          <a className="store-primary-button" href="/suscripciones/paquetes">
            Ver paquetes
          </a>
        </div>
      ) : (
        <div className="store-cart-grid">
          <div className="store-cart-items">
            {items.map((item) => (
              <article className="store-cart-row" key={item.id}>
                <div>
                  <small>Paquete</small>
                  <h2>{item.name}</h2>
                </div>
                <div className="store-quantity">
                  <button
                    type="button"
                    aria-label={`Quitar una unidad de ${item.name}`}
                    onClick={() =>
                      item.quantity > 1
                        ? save(
                            items.map((entry) =>
                              entry.id === item.id
                                ? { ...entry, quantity: entry.quantity - 1 }
                                : entry,
                            ),
                          )
                        : save(items.filter((entry) => entry.id !== item.id))
                    }
                  >
                    −
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Añadir una unidad de ${item.name}`}
                    onClick={() =>
                      save(
                        items.map((entry) =>
                          entry.id === item.id
                            ? { ...entry, quantity: entry.quantity + 1 }
                            : entry,
                        ),
                      )
                    }
                  >
                    +
                  </button>
                </div>
                <strong>{money(item.price * item.quantity)}</strong>
                <button
                  className="store-remove"
                  type="button"
                  onClick={() =>
                    save(items.filter((entry) => entry.id !== item.id))
                  }
                >
                  Eliminar
                </button>
              </article>
            ))}
          </div>
          <aside className="store-order">
            <h2>Resumen</h2>
            <p>
              <span>Total por entrega de prueba</span>
              <strong>{money(total)}</strong>
            </p>
            <p>
              Domicilio <strong>Incluido</strong>
            </p>
            <progress
              className="delivery-progress"
              aria-label="Mínimo por entrega"
              max={minimumDelivery}
              value={Math.min(total, minimumDelivery)}
            />
            {total < minimumDelivery && (
              <p role="status">
                Te faltan {money(minimumDelivery - total)} para el mínimo de{" "}
                {money(minimumDelivery)} por entrega.
              </p>
            )}
            <label>
              Frecuencia{" "}
              <select
                value={frequency}

                onChange={(e) => {
                  choose({
                    ...preferences,
                    frequency: selectedFrequency(e.target.value),
                  });
                }}
              >
                {Object.entries(frequencies).map(([value, period]) => (
                  <option key={value} value={value}>
                    {period.label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Renovación</legend>
              <label>
                <input
                  type="radio"
                  checked={payment === "card"}
                  onChange={() => {
                    choose({ ...preferences, payment: "card" });
                  }}
                />{" "}
                Automática con tarjeta de prueba
              </label>
              <label>
                <input
                  type="radio"
                  checked={payment === "pse"}
                  onChange={() => {
                    choose({ ...preferences, payment: "pse" });
                  }}
                />{" "}
                Manual con PSE de prueba
              </label>
            </fieldset>
            {total < minimumDelivery ? (
              <button disabled className="store-primary-button store-wide">
                Continuar al pago
              </button>
            ) : (
              <Link
                className="store-primary-button store-wide"
                href={`/suscripciones/pago?metodo=${payment}&frecuencia=${frequency}`}
              >
                Continuar al pago
              </Link>
            )}
            {status && <p role="alert">{status}</p>}
          </aside>
        </div>
      )}
    </section>
  );
}
