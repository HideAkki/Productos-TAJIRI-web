"use client";
import { useEffect, useState } from "react";
import { bogotaToday, dayLabel } from "../store/fulfillment";
import { makeAnalyticsAPI, SessionExpiredError } from "./api";
export default function Calendar({
  api,
  onExpired,
}: {
  api: ReturnType<typeof makeAnalyticsAPI>;
  onExpired: () => void;
}) {
  const [days, setDays] = useState<string[] | null>(null),
    [day, setDay] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    api
      .calendar()
      .then((r) => {
        if (live) setDays(r.days);
      })
      .catch((e) => {
        if (live) {
          if (e instanceof SessionExpiredError) onExpired();
          else setStatus(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [api, onExpired]);
  async function change(method: "POST" | "DELETE", date: string) {
    setBusy(true);
    try {
      await api.calendar(method, date);
      setDays((await api.calendar()).days);
      setStatus(
        method === "POST"
          ? "Fecha habilitada."
          : "Fecha retirada para nuevas reservas.",
      );
      setDay("");
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else setStatus(e instanceof Error ? e.message : "Error al guardar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <div className="ad-heading">
        <div>
          <h1>
            Calendario<span>.</span>
          </h1>
          <p>
            Habilita las fechas que los clientes pueden elegir para su primera
            entrega.
          </p>
        </div>
      </div>
      <form
        className="order-filters"
        onSubmit={(e) => {
          e.preventDefault();
          void change("POST", day);
        }}
      >
        <label>
          Fecha de entrega
          <input
            required
            type="date"
            min={bogotaToday()}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        <button
          className="ad-primary"
          disabled={busy || day <= bogotaToday() || days?.includes(day)}
        >
          Habilitar fecha
        </button>
      </form>
      <p role="status">{status}</p>
      {days === null ? (
        !status && <p>Cargando calendario…</p>
      ) : !days.length ? (
        <p>Aún no hay fechas habilitadas.</p>
      ) : (
        <ul className="order-list">
          {days.map((d) => (
            <li className="order-card" key={d}>
              {dayLabel(d)}
              <button
                className="ad-secondary"
                disabled={busy}
                onClick={() => change("DELETE", d)}
              >
                Retirar fecha
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
