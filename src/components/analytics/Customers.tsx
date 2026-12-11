"use client";
import { useEffect, useState, type FormEvent } from "react";
import { frequencyLabel } from "../store/frequency";
import { money } from "../store/store-data";
import {
  customerChargeStates,
  customerSubscriptionStates,
  customersPageSize,
  SessionExpiredError,
  type AdminCustomer,
  type CustomerFilter,
  type makeAnalyticsAPI,
} from "./api";

const date = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeZone: "America/Bogota",
});

function CustomerCard({ customer }: { customer: AdminCustomer }) {
  return (
    <article className="order-card customer-card">
      <header>
        <div>
          <h2>{customer.name || customer.email}</h2>
          {customer.name && <p>{customer.email}</p>}
          <small>
            {customer.city && customer.city + " · "}Registro del{" "}
            {date.format(new Date(customer.registered_at))}
          </small>
        </div>
      </header>
      {customer.subscriptions.length === 0 ? (
        <p className="customer-none">Sin suscripción</p>
      ) : (
        <ul className="customer-subscriptions">
          {customer.subscriptions.map((sub) => (
            <li key={sub.id}>
              <div className="customer-sub-heading">
                <h3>{sub.packages || "Suscripción"}</h3>
                <span className={"order-state customer-" + sub.state}>
                  {customerSubscriptionStates[sub.state]}
                </span>
              </div>
              <p>
                {money(sub.amount / 100)} · {frequencyLabel(sub)} ·{" "}
                {sub.method === "card" ? "Tarjeta" : "PSE"}
              </p>
              <dl>
                <div>
                  <dt>Pagos aprobados</dt>
                  <dd>{sub.approved_count}</dd>
                </div>
                <div>
                  <dt>Último cobro</dt>
                  <dd>
                    {sub.last_charge
                      ? customerChargeStates[sub.last_charge]
                      : "Sin cobros"}
                  </dd>
                </div>
                {sub.state === "active" && (
                  <div>
                    <dt>
                      {sub.renewal_due
                        ? "Renovación pendiente desde"
                        : "Próxima renovación"}
                    </dt>
                    <dd>{date.format(new Date(sub.due_at))}</dd>
                  </div>
                )}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function Customers({
  api,
  onExpired,
}: {
  api: ReturnType<typeof makeAnalyticsAPI>;
  onExpired: () => void;
}) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({
    search: "",
    state: "" as CustomerFilter,
    page: 0,
  });
  const [result, setResult] = useState<{
    query: typeof query;
    rows: AdminCustomer[];
    error?: string;
  } | null>(null);
  const current = result?.query === query ? result : null;
  useEffect(() => {
    let live = true;
    api
      .customers(query.search, query.state, query.page)
      .then((rows) => {
        if (!live) return;
        if (!rows.length && query.page > 0)
          setQuery({ ...query, page: query.page - 1 });
        else setResult({ query, rows });
      })
      .catch((e: unknown) => {
        if (!live) return;
        if (e instanceof SessionExpiredError) onExpired();
        else
          setResult({
            query,
            rows: [],
            error:
              e instanceof Error
                ? e.message
                : "No se pudieron consultar los clientes.",
          });
      });
    return () => {
      live = false;
    };
  }, [api, onExpired, query]);
  function search(event: FormEvent) {
    event.preventDefault();
    setQuery({ ...query, search: input.trim(), page: 0 });
  }
  return (
    <section aria-label="Directorio de clientes">
      <div className="ad-heading">
        <div>
          <h1>
            Clientes<span>.</span>
          </h1>
          <p>
            Consulta las cuentas registradas, sus suscripciones y los cobros de
            prueba.
          </p>
        </div>
        <button className="ad-secondary" onClick={() => setQuery({ ...query })}>
          Actualizar
        </button>
      </div>
      <form className="order-filters" onSubmit={search}>
        <label>
          Nombre o correo
          <input
            type="search"
            maxLength={254}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <label>
          Suscripción
          <select
            value={query.state}
            onChange={(e) =>
              setQuery({
                ...query,
                state: e.target.value as CustomerFilter,
                page: 0,
              })
            }
          >
            <option value="">Todos los clientes</option>
            <option value="none">Sin suscripción</option>
            {Object.entries(customerSubscriptionStates).map(
              ([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>
        <button className="ad-secondary">Buscar</button>
      </form>
      {!current ? (
        <p className="ad-empty" role="status">
          Consultando clientes…
        </p>
      ) : current.error ? (
        <p className="ad-message ad-error" role="alert">
          {current.error}
        </p>
      ) : !current.rows.length ? (
        <p className="ad-empty">
          {query.search || query.state
            ? "No hay clientes que coincidan con la búsqueda."
            : "Todavía no hay clientes registrados."}
        </p>
      ) : (
        <>
          <div className="order-list">
            {current.rows.slice(0, customersPageSize).map((customer) => (
              <CustomerCard key={customer.id} customer={customer} />
            ))}
          </div>
          {(query.page > 0 || current.rows.length > customersPageSize) && (
            <nav aria-label="Páginas de clientes" className="order-pagination">
              <button
                className="ad-secondary"
                disabled={query.page === 0}
                onClick={() => setQuery({ ...query, page: query.page - 1 })}
              >
                Anterior
              </button>
              <span>Página {query.page + 1}</span>
              <button
                className="ad-secondary"
                disabled={current.rows.length <= customersPageSize}
                onClick={() => setQuery({ ...query, page: query.page + 1 })}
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
