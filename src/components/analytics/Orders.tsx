"use client";
import { useEffect, useState, type FormEvent } from "react";
import { dayLabel } from "../store/fulfillment";
import { products } from "../products/products";
import { money, storeProducts } from "../store/store-data";
import {
  ordersPageSize,
  orderStates,
  SessionExpiredError,
  type AdminOrder,
  type OrderState,
  type makeAnalyticsAPI,
} from "./api";

type Props = {
  api: ReturnType<typeof makeAnalyticsAPI>;
  onExpired: () => void;
};
const advances: Partial<Record<OrderState, { to: OrderState; label: string }>> =
  {
    pending: { to: "preparing", label: "Empezar preparación" },
    preparing: { to: "shipped", label: "Marcar como enviado" },
    shipped: { to: "delivered", label: "Marcar como entregado" },
  };
const dateFormat = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Bogota",
});
const describe = (e: unknown) =>
  e instanceof Error ? e.message : "No se pudo completar la consulta.";

export default function Orders({ api, onExpired }: Props) {
  const [state, setState] = useState<OrderState | "">("");
  const [search, setSearch] = useState("");
  const [email, setEmail] = useState("");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [updating, setUpdating] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<{
    key: string;
    rows: AdminOrder[];
    error?: string;
  } | null>(null);
  const key = JSON.stringify([state, email, page, revision]);
  const current = result?.key === key ? result : null;

  useEffect(() => {
    let live = true;
    api
      .orders(state, email, page)
      .then((rows) => {
        if (!live) return;
        if (!rows.length && page > 0) {
          setPage(page - 1);
          return;
        }
        setResult({ key, rows });
      })
      .catch((e) => {
        if (!live) return;
        if (e instanceof SessionExpiredError) {
          onExpired();
          return;
        }
        setResult({ key, rows: [], error: describe(e) });
      });
    return () => {
      live = false;
    };
  }, [api, onExpired, state, email, page, key]);
  function filter(e: FormEvent) {
    e.preventDefault();
    setEmail(search.trim());
    setPage(0);
    setNotice("");
    setRevision((n) => n + 1);
  }
  async function advance(order: AdminOrder, to: OrderState) {
    setUpdating(order.id);
    setNotice("");
    try {
      await api.advanceOrder(order.id, to);
      setNotice(
        "Pedido " +
          order.id.slice(0, 8) +
          " actualizado a «" +
          orderStates[to] +
          "».",
      );
    } catch (e) {
      if (e instanceof SessionExpiredError) {
        onExpired();
        return;
      }
      setNotice(describe(e));
    } finally {
      setUpdating("");
      setRevision((n) => n + 1);
    }
  }
  return (
    <section aria-label="Gestión de pedidos">
      <div className="ad-heading">
        <div>
          <h1>
            Pedidos<span>.</span>
          </h1>
          <p>
            Prepara y despacha las entregas de suscripciones con pago aprobado.
          </p>
        </div>
        <button
          className="ad-secondary"
          disabled={!!updating}
          onClick={() => {
            setNotice("");
            setRevision((n) => n + 1);
          }}
        >
          Actualizar
        </button>
      </div>
      <form className="order-filters" onSubmit={filter}>
        <label>
          Estado de entrega
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value as OrderState | "");
              setPage(0);
              setNotice("");
            }}
          >
            <option value="">Todos los estados</option>
            {Object.entries(orderStates).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Correo del cliente
          <input
            type="search"
            value={search}
            maxLength={254}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por correo"
          />
        </label>
        <button className="ad-secondary">Buscar</button>
      </form>
      {notice && (
        <p className="ad-message" role="status">
          {notice}
        </p>
      )}
      {!current ? (
        <p className="ad-empty" role="status">
          Consultando pedidos…
        </p>
      ) : current.error ? (
        <p className="ad-message ad-error" role="alert">
          {current.error}
        </p>
      ) : current.rows.length === 0 ? (
        <p className="ad-empty">
          {state || email
            ? "No hay pedidos que coincidan con el filtro."
            : "Todavía no hay pedidos. Aparecerán al aprobarse el primer pago o una renovación."}
        </p>
      ) : (
        <>
          <div className="order-list">
            {current.rows.slice(0, ordersPageSize).map((order) => {
              const action = advances[order.state];
              return (
                <article className="order-card" key={order.id}>
                  <header>
                    <div>
                      <small>Pedido {order.id.slice(0, 8)}</small>
                      <h2>{order.delivery.name || order.email}</h2>
                    </div>
                    <span className={"order-state " + order.state}>
                      {orderStates[order.state]}
                    </span>
                  </header>
                  <p>
                    {dateFormat.format(new Date(order.created_at))} ·{" "}
                    {order.delivery.city}
                  </p>
                  <p>
                    <strong>{money(order.amount / 100)}</strong> ·{" "}
                    {order.method === "card" ? "Tarjeta" : "PSE"}
                  </p>
                  <details>
                    <summary>Ver productos y datos de entrega</summary>
                    <p>
                      {order.delivery.address} · {order.delivery.city}
                      <br />
                      {order.email}
                      {order.delivery.phone && (
                        <>
                          <br />
                          {order.delivery.phone}
                        </>
                      )}
                    </p>
                    {order.delivery_day && (
                      <p>Fecha de entrega · {dayLabel(order.delivery_day)}</p>
                    )}
                    <ul>
                      {order.items.map((item, i) => (
                        <li key={i}>
                          <strong>
                            {item.quantity} × {item.name}
                          </strong>
                          {item.contents?.length ? (
                            <ul>
                              {item.contents.map((line) => (
                                <li key={line.id}>
                                  {line.quantity} ×{" "}
                                  {line.name ||
                                    storeProducts.find((p) => p.id === line.id)
                                      ?.name ||
                                    products.find((p) => p.slug === line.id)
                                      ?.name ||
                                    line.id}{" "}
                                  por paquete{" "}
                                  {line.unitPrice !== undefined &&
                                    " · " +
                                      money(line.unitPrice) +
                                      " por unidad"}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    <small>Referencia {order.id}</small>
                  </details>
                  {action && (
                    <button
                      className="ad-primary"
                      disabled={!!updating}
                      onClick={() => void advance(order, action.to)}
                    >
                      {updating === order.id ? "Guardando…" : action.label}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          {(page > 0 || current.rows.length > ordersPageSize) && (
            <nav aria-label="Páginas de pedidos" className="order-pagination">
              <button
                className="ad-secondary"
                disabled={!page}
                onClick={() => setPage(page - 1)}
              >
                Anterior
              </button>
              <span>Página {page + 1}</span>
              <button
                className="ad-secondary"
                disabled={current.rows.length <= ordersPageSize}
                onClick={() => setPage(page + 1)}
              >
                Siguiente
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
