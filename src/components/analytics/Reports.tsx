"use client";
import { useEffect, useState } from "react";
import { bogotaToday, dayLabel, validDay } from "../store/fulfillment";
import { money } from "../store/store-data";
import { subscriptionIdentity } from "@/lib/store/identity";
import {
  customerSubscriptionStates,
  SessionExpiredError,
  type makeAnalyticsAPI,
} from "./api";

type Api = ReturnType<typeof makeAnalyticsAPI>;
type Sales = Awaited<ReturnType<Api["commercial"]>>;
type Plan = Awaited<ReturnType<Api["production"]>>;
const currency = (cents: number) => money(cents / 100);
function comparison(value: number, previous: number) {
  if (!previous)
    return value
      ? "Sin base de comparación"
      : "Sin actividad en ambos periodos";
  return (
    new Intl.NumberFormat("es-CO", {
      style: "percent",
      signDisplay: "exceptZero",
      maximumFractionDigits: 1,
    }).format((value - previous) / previous) + " frente al periodo anterior"
  );
}
function Commercial({ data }: { data: Sales }) {
  const maximum = Math.max(1, ...data.daily.map((d) => d.amount));
  const states = Object.keys(
    data.subscriptions,
  ) as (keyof Sales["subscriptions"])[];
  const total = states.reduce((n, key) => n + data.subscriptions[key], 0);
  return (
    <>
      <div className="an-stats report-stats">
        <article>
          <span>INGRESOS APROBADOS</span>
          <strong>{currency(data.amount)}</strong>
          <small>{comparison(data.amount, data.priorAmount)}</small>
        </article>
        <article>
          <span>PEDIDOS PAGADOS</span>
          <strong>{data.count}</strong>
          <small>{comparison(data.count, data.priorCount)}</small>
        </article>
        <article>
          <span>PROMEDIO POR PEDIDO</span>
          <strong>
            {data.count ? currency(data.amount / data.count) : "—"}
          </strong>
          <small>Domicilio incluido</small>
        </article>
      </div>
      <div className="an-panel">
        <div className="an-panel-heading">
          <h2>Ingresos diarios</h2>
          <span>Pesos colombianos</span>
        </div>
        {data.count ? (
          <>
            <div
              className="an-chart"
              role="img"
              aria-label="Ingresos diarios por fecha de pago"
            >
              <div className="an-bars">
                {data.daily.map((d) => (
                  <div
                    className="an-bar-slot"
                    key={d.day}
                    title={dayLabel(d.day) + " · " + currency(d.amount)}
                  >
                    <div
                      className="an-bar"
                      style={{
                        height: d.amount
                          ? Math.max(2, (100 * d.amount) / maximum) + "%"
                          : 0,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="an-axis">
                <span>{dayLabel(data.daily[0].day)}</span>
                <span>{dayLabel(data.daily[data.daily.length - 1].day)}</span>
              </div>
            </div>
            <details className="report-days">
              <summary>Ver días con ventas</summary>
              {data.daily
                .filter((d) => d.orders)
                .map((d) => (
                  <p key={d.day}>
                    {dayLabel(d.day)} · {d.orders}{" "}
                    {d.orders === 1 ? "pedido" : "pedidos"}{" "}
                    <b>{currency(d.amount)}</b>
                  </p>
                ))}
            </details>
          </>
        ) : (
          <p>Aún no hay pedidos pagados en este periodo.</p>
        )}
      </div>
      <div className="order-list">
        <article className="an-panel">
          <div className="an-panel-heading">
            <h2>Suscripciones actuales</h2>
            <span>{total} en total</span>
          </div>
          {states.map((key) => (
            <div key={key} className="an-page">
              <span>{customerSubscriptionStates[key]}</span>
              <div className="an-track">
                <i
                  style={{
                    width:
                      (100 * data.subscriptions[key]) / Math.max(1, total) +
                      "%",
                  }}
                />
              </div>
              <b>{data.subscriptions[key]}</b>
            </div>
          ))}
        </article>
        <article className="an-panel">
          <div className="an-panel-heading">
            <h2>Ingresos por medio de pago</h2>
          </div>
          <p className="report-method">
            Tarjeta <b>{currency(data.card)}</b>
          </p>
          <p className="report-method">
            PSE <b>{currency(data.amount - data.card)}</b>
          </p>
        </article>
      </div>
    </>
  );
}

function Production({ data }: { data: Plan }) {
  const pending = data.products.reduce((sum, p) => sum + p.pending, 0);
  const preparing = data.products.reduce((sum, p) => sum + p.preparing, 0);
  const forecast = data.products.reduce((sum, p) => sum + p.forecast, 0);
  return (
    <>
      <div className="an-stats report-stats">
        <article>
          <span>PEDIDOS PAGADOS</span>
          <strong>{data.orders}</strong>
          <small>Por preparar o en preparación</small>
        </article>
        <article>
          <span>UNIDADES CONFIRMADAS</span>
          <strong>{pending + preparing}</strong>
          <small>
            {pending} por preparar · {preparing} en preparación
          </small>
        </article>
        <article>
          <span>UNIDADES PREVISTAS</span>
          <strong>{forecast}</strong>
          <small>{data.renewals} renovaciones por cobrar</small>
        </article>
      </div>
      <article className="an-panel">
        <div className="an-panel-heading">
          <h2>{dayLabel(data.day)}</h2>
          <span>Unidades por presentación</span>
        </div>
        {data.incomplete > 0 && (
          <p className="ad-message ad-error" role="alert">
            Hay registros sin desglose de productos ({data.incomplete}). Revisa
            los pedidos antes de producir.
          </p>
        )}
        {!data.products.length ? (
          <p>
            No hay producción pendiente ni renovaciones previstas para esta
            fecha.
          </p>
        ) : (
          <>
            <table className="production-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Por preparar</th>
                  <th>En preparación</th>
                  <th>Por cobrar</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    <td>{p.pending}</td>
                    <td>{p.preparing}</td>
                    <td>{p.forecast}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Total</th>
                  <td>{pending}</td>
                  <td>{preparing}</td>
                  <td>{forecast}</td>
                </tr>
              </tfoot>
            </table>
            <p className="an-note">
              La previsión corresponde a la próxima entrega de cada suscripción
              activa pendiente de cobro. Los pedidos enviados y entregados se
              excluyen del plan.
            </p>
          </>
        )}
      </article>
    </>
  );
}

export default function Reports({
  api,
  section,
  onExpired,
}: {
  api: Api;
  section: "commercial" | "production";
  onExpired: () => void;
}) {
  const [period, setPeriod] = useState(30);
  const [day, setDay] = useState(bogotaToday);
  const [revision, setRevision] = useState(0);
  const sales = section === "commercial";
  const [result, setResult] = useState<{
    key: string;
    data?: Sales | Plan;
    error?: string;
  }>();
  const key = [section, period, day, revision].join("/");
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    if (!sales && !validDay(day)) return;
    let live = true;
    const request = sales ? api.commercial(period) : api.production(day);
    request
      .then((data) => {
        if (live) setResult({ key, data });
      })
      .catch((e) => {
        if (!live) return;
        if (e instanceof SessionExpiredError) onExpired();
        else
          setResult({
            key,
            error: e.message || "No se pudo cargar el informe.",
          });
      });
    return () => {
      live = false;
    };
  }, [api, day, key, onExpired, period, sales]);
  return (
    <section className="admin-reports">
      <div className="ad-heading">
        <div>
          <h1>
            {sales ? "Resumen comercial" : "Plan de producción"}
            <span>.</span>
          </h1>
          <p>{subscriptionIdentity} · Datos de prueba · Hora de Colombia</p>
        </div>
      </div>
      <div className="order-filters">
        {sales ? (
          <label>
            Periodo
            <select
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
            >
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  Últimos {n} días
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label>
              Fecha de entrega
              <input
                required
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <button
              className="ad-secondary"
              onClick={() => setDay(bogotaToday())}
            >
              Hoy
            </button>
          </>
        )}
        <button
          className="ad-primary"
          onClick={() => setRevision((n) => n + 1)}
        >
          Actualizar
        </button>
      </div>
      {!sales && !validDay(day) ? (
        <p>Selecciona una fecha de entrega.</p>
      ) : current?.error ? (
        <p className="ad-message ad-error" role="alert">
          {current.error}
        </p>
      ) : !current?.data ? (
        <p role="status">Cargando informe…</p>
      ) : "daily" in current.data ? (
        <Commercial data={current.data} />
      ) : (
        <Production data={current.data} />
      )}
    </section>
  );
}
