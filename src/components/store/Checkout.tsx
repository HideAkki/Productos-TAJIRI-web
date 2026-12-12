"use client";
import Link from "next/link";
import {
  useState,
  useRef,
  useEffect,
  useEffectEvent,
  type FormEvent,
} from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CreditCard, Check } from "lucide-react";
import { useWorkspace } from "./Workspace";
import { message, storeRequest } from "./account";
import { frequencies, selectedFrequency, type Frequency } from "./frequency";
import { readDelivery } from "./delivery";
import { covered, dayLabel, minimumDelivery } from "./fulfillment";
import { money, quoteBox } from "./store-data";

type Contract = { acceptance_token: string; permalink: string };
type Agreements = { terms: Contract; personal: Contract };
type Selection = {
  frequency: Frequency;
  payment: "card" | "pse";
  total: number;
};

function GatewayPayment({
  frequency,
  payment,
  total,
  day,
}: Selection & { day: string }) {
  const {
    user,
    items,
    personal,
    catalog,
    options,
    setCart: saveCart,
  } = useWorkspace();
  const router = useRouter();
  const hasDelivery = !!(user && readDelivery(user.user_metadata));
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const [agreements, setAgreements] = useState<Agreements | null>(null);
  const [acceptTerms, setTerms] = useState(false),
    [acceptData, setData] = useState(false),
    [authorization, setAuthorization] = useState("");
  const lock = useRef(false);
  const customerId = user?.id;
  useEffect(() => {
    if (!customerId || !hasDelivery) return;
    let live = true;
    storeRequest("contratos")
      .then((data) => {
        if (live) setAgreements(data);
      })
      .catch((e) => {
        if (live) setStatus(message(e));
      });
    return () => {
      live = false;
    };
  }, [customerId, hasDelivery]);
  const selection = JSON.stringify([
    frequency,
    payment,
    total,
    day,
    user?.user_metadata.address,
    user?.user_metadata.city,
    items.map((i) => [
      i.id,
      i.quantity,
      catalog.find((p) => p.id === i.id)?.revision,
    ]),
  ]);
  const agreeBilling = selection === authorization;
  async function startPayment() {
    if (
      lock.current ||
      !user ||
      !hasDelivery ||
      !agreements ||
      !agreeBilling ||
      !acceptTerms ||
      !acceptData
    )
      return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    try {
      const quote = quoteBox(items, frequency, personal, catalog, options);
      const lines = quote.items.map(({ id, quantity }) => ({
        id,
        quantity,
        revision: catalog.find((p) => p.id === id)?.revision,
      }));
      const fingerprint = JSON.stringify([
        user.id,
        payment,
        frequency,
        lines,
        day,
        user.user_metadata.address,
        user.user_metadata.city,
        quote.amount,
      ]);
      const key = "tajiri-store-checkout";
      let previous;
      try {
        previous = JSON.parse(sessionStorage.getItem(key) || "null");
      } catch {}
      const id =
        previous?.fingerprint === fingerprint
          ? previous.id
          : crypto.randomUUID();
      sessionStorage.setItem(key, JSON.stringify({ id, fingerprint }));
      await storeRequest("cobro", "POST", {
        id,
        items: lines,
        firstDay: day,
        expectedDelivery: readDelivery(user.user_metadata),
        expectedAmount: quote.amount,
        frequency,
        method: payment,
        authorized: true,
        terms: agreements.terms.acceptance_token,
        personal: agreements.personal.acceptance_token,
      });
      saveCart([]);
      sessionStorage.removeItem(key);
      router.push("/suscripciones/perfil");
    } catch (e) {
      setStatus(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!user)
    return (
      <Link
        className="store-primary-button"
        href={`/suscripciones/acceso?volver=pago&metodo=${payment}&frecuencia=${frequency}`}
      >
        Iniciar sesión para continuar
      </Link>
    );
  if (!hasDelivery)
    return (
      <Link className="store-primary-button" href="/suscripciones/perfil">
        Completar datos de entrega
      </Link>
    );
  return (
    <div className="store-order gateway-payment">
      <p>
        {payment === "card"
          ? "Wompi Sandbox usará la tarjeta de prueba configurada."
          : "La renovación de prueba con PSE se autoriza manualmente."}
      </p>
      {!agreements && !status && <p role="status">Cargando autorizaciones…</p>}
      {agreements && (
        <fieldset disabled={busy}>
          <legend>Autorizaciones</legend>
          <label>
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setTerms(e.target.checked)}
            />{" "}
            Acepto los{" "}
            <a
              href={agreements.terms.permalink}
              target="_blank"
              rel="noreferrer"
            >
              términos de Wompi
            </a>
            .
          </label>
          <label>
            <input
              type="checkbox"
              checked={acceptData}
              onChange={(e) => setData(e.target.checked)}
            />{" "}
            Acepto el{" "}
            <a
              href={agreements.personal.permalink}
              target="_blank"
              rel="noreferrer"
            >
              tratamiento de datos
            </a>
            .
          </label>
          <label>
            <input
              type="checkbox"
              checked={agreeBilling}
              onChange={(e) =>
                setAuthorization(e.target.checked ? selection : "")
              }
            />{" "}
            {payment === "card"
              ? "Autorizo el cobro automático de prueba de"
              : "Confirmo el pago manual de prueba de"}{" "}
            {money(total)} {frequencies[frequency].interval}.
          </label>
        </fieldset>
      )}
      <button
        type="button"
        className="store-primary-button store-wide"
        disabled={
          busy ||
          !user ||
          !agreements ||
          !acceptData ||
          !acceptTerms ||
          !agreeBilling
        }
        onClick={() => void startPayment()}
      >
        {busy ? "Procesando…" : "Confirmar suscripción de prueba"}
      </button>
      {status && (
        <p className="store-status" role="status">
          {status}
        </p>
      )}
    </div>
  );
}

const testNumber = "4242 4242 4242 4242";

function DemoPayment({ payment, total }: Selection) {
  const [complete, setComplete] = useState(false);
  const [number, setNumber] = useState("");
  const [holder, setHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const confirmation = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (complete) confirmation.current?.focus();
  }, [complete]);
  function fill() {
    setNumber(testNumber);
    setHolder("Cliente de prueba");
    setExpiry("12/" + String(new Date().getFullYear() + 2).slice(-2));
    setCode("123");
    setError("");
  }
  function simulate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (payment === "card") {
      if (number !== testNumber || code !== "123") {
        setError(
          "Usa la tarjeta de prueba 4242 4242 4242 4242 y el código 123.",
        );
        return;
      }
      if (!holder.trim()) {
        setError("Escribe un nombre de prueba para el titular.");
        return;
      }
      const [month, year] = expiry.split("/").map(Number);
      if (
        !/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(expiry) ||
        new Date(2000 + year, month, 1) <= new Date()
      ) {
        setError(
          "Revisa el vencimiento. Usa una fecha vigente en formato MM/AA.",
        );
        return;
      }
    }
    setNumber("");
    setHolder("");
    setExpiry("");
    setCode("");
    setError("");
    setComplete(true);
  }
  if (complete)
    return (
      <div className="checkout-result">
        <Check aria-hidden="true" />
        <h2 tabIndex={-1} ref={confirmation}>
          Simulación completada
        </h2>
        <p>
          Probaste un pago de {money(total)}. No se realizó ningún cobro ni se
          creó una suscripción.
        </p>
        <Link href="/suscripciones/paquetes" className="store-primary-button">
          Volver a paquetes
        </Link>
      </div>
    );
  return (
    <form
      className="checkout-form"
      autoComplete="off"
      data-clarity-mask="true"
      onSubmit={simulate}
    >
      {payment === "card" ? (
        <>
          <div className="checkout-form-heading">
            <CreditCard aria-hidden="true" />
            <h2>Datos de la tarjeta</h2>
          </div>
          <p>
            Usa solo datos ficticios. Puedes escribirlos o cargar la tarjeta de
            prueba.
          </p>
          <button type="button" className="checkout-fill" onClick={fill}>
            Usar datos de prueba
          </button>
          <label>
            Número de tarjeta
            <input
              inputMode="numeric"
              autoComplete="off"
              required
              placeholder={testNumber}
              value={number}
              onChange={(e) =>
                setNumber(
                  e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 16)
                    .replace(/(.{4})(?=.)/g, "$1 "),
                )
              }
            />
          </label>
          <label>
            Nombre del titular
            <input
              autoComplete="off"
              required
              maxLength={80}
              placeholder="Cliente de prueba"
              value={holder}
              onChange={(e) => setHolder(e.target.value)}
            />
          </label>
          <div className="checkout-fields">
            <label>
              Vencimiento
              <input
                inputMode="numeric"
                autoComplete="off"
                required
                placeholder="MM/AA"
                value={expiry}
                onChange={(e) =>
                  setExpiry(
                    e.target.value
                      .replace(/\D/g, "")
                      .slice(0, 4)
                      .replace(/^(\d{2})(\d)/, "$1/$2"),
                  )
                }
              />
            </label>
            <label>
              Código de seguridad
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                required
                placeholder="123"
                maxLength={3}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </label>
          </div>
        </>
      ) : (
        <>
          <h2>Pago de prueba con PSE</h2>
          <p>Simula la confirmación de un pago manual por PSE.</p>
        </>
      )}
      {error && (
        <p className="access-feedback" data-error="true" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="store-primary-button">
        Simular pago de {money(total)}{" "}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}

export default function Checkout({ gateway }: { gateway: boolean }) {
  const query = useSearchParams();
  const {
    ready,
    personalReady,
    user,
    items,
    openCart,
    preferences,
    setPreferences,
  } = useWorkspace();
  const frequency = query.has("frecuencia")
    ? selectedFrequency(query.get("frecuencia"))
    : preferences.frequency;
  const payment = query.has("metodo")
    ? query.get("metodo") === "pse"
      ? "pse"
      : "card"
    : preferences.payment;
  const rememberSelection = useEffectEvent(() => {
    if (preferences.frequency !== frequency || preferences.payment !== payment)
      setPreferences({ frequency, payment });
  });
  useEffect(() => {
    if (personalReady) rememberSelection();
  }, [personalReady, frequency, payment]);
  const total = items.reduce((n, item) => n + item.quantity * item.price, 0);
  const [days, setDays] = useState<string[]>([]),
    [day, setDay] = useState(""),
    [calendarStatus, setCalendarStatus] = useState("Cargando fechas…");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/suscripciones/calendario", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        setDays(data.days);
        setCalendarStatus(
          data.days.length ? "" : "Todavía no hay fechas habilitadas.",
        );
      })
      .catch((e) => {
        if (!controller.signal.aborted) setCalendarStatus(message(e));
      });
    return () => controller.abort();
  }, []);
  const delivery = user && readDelivery(user.user_metadata);
  const key = JSON.stringify([
    user?.id,
    day,
    payment,
    frequency,
    items.map((i) => [i.id, i.quantity, i.price]),
  ]);
  return (
    <section className="store-section checkout-page">
      <div className="store-heading">
        <div>
          <p className="store-eyebrow">
            {gateway ? "Wompi Sandbox" : "Simulador de pago"}
          </p>
          <h1>
            Pago con <em>{payment === "card" ? "tarjeta" : "PSE"}.</em>
          </h1>
          {!gateway && (
            <p>Prueba el pago de tu suscripción sin realizar cargos.</p>
          )}
        </div>
      </div>
      {!ready || !personalReady ? (
        <p role="status">Cargando tu selección…</p>
      ) : !items.length ? (
        <div className="store-empty">
          <p>Elige un paquete para continuar al pago.</p>
          <Link className="store-primary-button" href="/suscripciones/paquetes">
            Ver paquetes
          </Link>
        </div>
      ) : (
        <div className="checkout-layout">
          <div className="checkout-panel" key={key}>
            {total < minimumDelivery ? (
              <p>
                Te faltan {money(minimumDelivery - total)} para el mínimo por
                entrega.
              </p>
            ) : !user ? (
              <Link
                className="store-primary-button"
                href={`/suscripciones/acceso?volver=pago&metodo=${payment}&frecuencia=${frequency}`}
              >
                Iniciar sesión para elegir la entrega
              </Link>
            ) : !delivery || !covered(delivery.city) ? (
              <p>
                Necesitas una dirección dentro del Área Metropolitana de
                Bucaramanga.{" "}
                <Link href="/suscripciones/perfil">Revisar dirección</Link>
              </p>
            ) : !day ? (
              <p>Selecciona la fecha de tu primera entrega.</p>
            ) : gateway ? (
              <GatewayPayment
                day={day}
                frequency={frequency}
                payment={payment}
                total={total}
              />
            ) : (
              <DemoPayment
                frequency={frequency}
                payment={payment}
                total={total}
              />
            )}
          </div>
          <aside className="checkout-summary">
            <h2>Tu entrega</h2>
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <strong>{money(item.quantity * item.price)}</strong>
                </li>
              ))}
            </ul>
            <p>
              Frecuencia <strong>{frequencies[frequency].label}</strong>
            </p>
            <p>
              Domicilio <strong>Incluido</strong>
            </p>
            {delivery && (
              <p>
                Dirección{" "}
                <strong>
                  {delivery.address}, {delivery.city}
                </strong>
              </p>
            )}
            <label>
              Primera entrega
              <select value={day} onChange={(e) => setDay(e.target.value)}>
                <option value="">Elegir fecha</option>
                {days.map((d) => (
                  <option key={d} value={d}>
                    {dayLabel(d)}
                  </option>
                ))}
              </select>
            </label>
            {calendarStatus && <p role="status">{calendarStatus}</p>}
            <p className="checkout-total">
              Total por entrega <strong>{money(total)}</strong>
            </p>
            <button
              className="store-text-button"
              type="button"
              onClick={openCart}
            >
              <ArrowLeft size={15} aria-hidden="true" /> Editar carrito
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
