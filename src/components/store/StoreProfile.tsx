"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { account, storeRequest, message } from "./account";
import DeliveryFields from "./DeliveryFields";
import SubscriptionEditor from "./SubscriptionEditor";
import { covered, dayLabel, minimumDelivery } from "./fulfillment";
import { type SubscriptionItem } from "./subscription-items";
import { deliveryFromForm, type Delivery } from "./delivery";
import { frequencyLabel, type Frequency } from "./frequency";
import SignOutButton from "./SignOutButton";
import { useWorkspace } from "./Workspace";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { money, availablePack, priceOf, productFor } from "./store-data";

type Box = {
  id: string;
  items: SubscriptionItem[];
  revision: number;
  delivery_day: string;
  delivery: Delivery;
  retry_at: string | null;
  changes: {
    state?: string;
    items?: SubscriptionItem[];
    amount?: number;
    delivery?: Delivery;
  };
  tajiri_test_orders: {
    id: string;
    delivery_day: string | null;
    created_at: string;
    delivery: Delivery;
    items: SubscriptionItem[];
    state: string;
    amount: number;
  }[];
  method: string;
  amount: number;
  months: number | null;
  frequency: Frequency | null;
  state: string;
  due_at: string;
  tajiri_test_charges: {
    id: string;
    status: string;
    created_at: string;
    notice?: string;
    due_at: string;
  }[];
};
const stateNames: Record<string, string> = {
  pending: "Pendiente de pago",
  active: "Activa",
  paused: "Pausada",
  failed: "Pago fallido",
  cancelled: "Cancelada",
};
const statuses: Record<string, string> = {
  PENDING: "Pendiente",
  APPROVED: "Aprobado",
  DECLINED: "Rechazado",
  ERROR: "Fallido",
  VOIDED: "Anulado",
};
const date = (s: string) =>
  new Date(s).toLocaleDateString("es-CO", { timeZone: "America/Bogota" });

function CustomerProfile({ user }: { user: User }) {
  const { options, personal, personalReady, addPack, openCart } =
    useWorkspace();
  const [boxes, setBoxes] = useState<Box[]>([]),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    const data = await storeRequest("cobro");
    setBoxes(data.boxes);
    setLoaded(true);
  }, []);
  useEffect(() => {
    let current = true;
    storeRequest("cobro")
      .then((data) => {
        if (current) {
          setBoxes(data.boxes);
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (current) setStatus(message(e));
      });
    return () => {
      current = false;
    };
  }, []);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    try {
      await fn();
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void action(async () => {
      const data = deliveryFromForm(form);
      if (!covered(data.city))
        throw Error(
          "Elige una dirección dentro del Área Metropolitana de Bucaramanga.",
        );
      const result = await account().auth.updateUser({
        data,
      });
      if (result.error) throw result.error;
      const response = await storeRequest("cobro", "PATCH", {
        action: "delivery",
      });
      await reload();
      setStatus(response.message);
    });
  }
  async function change(id: string, operation: string) {
    if (
      operation === "cancel" &&
      !window.confirm("¿Cancelar las próximas renovaciones de esta caja?")
    )
      return;
    await action(async () => {
      const result = await storeRequest("cobro", "PATCH", {
        id,
        action: operation,
        revision: boxes.find((b) => b.id === id)?.revision,
      });
      await reload();
      if (result.message) setStatus(result.message);
      if (result.url) window.location.assign(result.url);
    });
  }
  return (
    <>
      <div className="profile-account">
        <span>{user.email}</span>
        <Link href="/suscripciones/recuperar">Cambiar contraseña</Link>
        <SignOutButton disabled={busy} />
      </div>
      <div className="store-profile-grid">
        <form className="store-profile-card store-fields" onSubmit={save}>
          <h2>Datos de entrega de prueba</h2>
          <DeliveryFields values={user.user_metadata} />
          <button className="store-primary-button" disabled={busy}>
            Guardar datos
          </button>
          <button
            className="store-text-button"
            type="button"
            onClick={openCart}
          >
            Abrir carrito
          </button>
        </form>
        <div className="store-profile-main">
          <section className="private-library">
            <div className="library-head">
              <h2>Mis paquetes privados</h2>
              <Link href="/suscripciones/paquetes/crear">Crear paquete</Link>
            </div>
            {!personalReady ? (
              <p>Cargando tus paquetes…</p>
            ) : personal.length === 0 ? (
              <p>Aquí aparecerán tus combinaciones guardadas.</p>
            ) : (
              personal.map((pack) => (
                <article className="store-profile-card" key={pack.id}>
                  <h3>{pack.name}</h3>
                  <p>
                    {pack.contents
                      .map(
                        (l) =>
                          l.quantity + " × " + productFor(l.id, options).name,
                      )
                      .join(" · ")}
                  </p>
                  <strong>{money(priceOf(pack.contents, options))}</strong>
                  <button
                    className="store-secondary-button"
                    disabled={!availablePack(pack, options)}
                    onClick={() => addPack(pack)}
                  >
                    {availablePack(pack, options)
                      ? "Añadir paquete al carrito"
                      : "Incluye un producto retirado"}
                  </button>
                </article>
              ))
            )}
          </section>
          <h2>Mis suscripciones</h2>
          {loaded && !boxes.length && (
            <p>
              Todavía no tienes cajas.{" "}
              <a href="/suscripciones/catalogo">Arma tu primera caja</a>.
            </p>
          )}
          {boxes.map((box) => (
            <article className="store-profile-card store-fields" key={box.id}>
              <h3>
                {box.items.map((i) => i.quantity + " × " + i.name).join(", ")}
              </h3>
              <p>
                {stateNames[box.state]} · {money(box.amount / 100)}{" "}
                {frequencyLabel(box)}
              </p>
              <p>
                {box.method === "card"
                  ? "Tarjeta de prueba · renovación automática"
                  : "PSE · renovación manual"}
              </p>
              {box.state !== "cancelled" && box.state !== "paused" && (
                <p>
                  Próxima entrega por cobrar · {dayLabel(box.delivery_day)}
                  <br />
                  {box.delivery.address}, {box.delivery.city}
                </p>
              )}
              {box.state !== "cancelled" &&
                (!box.items.every((i) =>
                  i.contents?.every((l) => l.unitPrice !== undefined),
                ) ||
                  box.amount < minimumDelivery * 100 ||
                  !covered(box.delivery.city || "")) && (
                  <p role="status">
                    Para habilitar las renovaciones de esta suscripción
                    anterior, revisa la cobertura y confirma tus productos con
                    el mínimo vigente.
                  </p>
                )}
              {Object.keys(box.changes).length > 0 && (
                <p>
                  Programado para la entrega siguiente:{" "}
                  {[
                    box.changes.state && stateNames[box.changes.state],
                    box.changes.delivery?.address,
                    box.changes.amount && money(box.changes.amount / 100),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {box.tajiri_test_charges
                .filter((c) => c.notice)
                .map((c) => (
                  <p className="store-status" key={c.id} role="status">
                    {c.notice}
                  </p>
                ))}
              <details>
                <summary>
                  Mis entregas ({box.tajiri_test_orders.length})
                </summary>
                {!box.tajiri_test_orders.length && (
                  <p>Aún no hay entregas pagadas.</p>
                )}
                {[...box.tajiri_test_orders]
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .map((o) => (
                    <section key={o.id}>
                      <h4>
                        {o.delivery_day
                          ? dayLabel(o.delivery_day)
                          : "Pedido del " + date(o.created_at)}
                      </h4>
                      <p>
                        Pagada ·{" "}
                        {
                          (
                            {
                              pending: "Por preparar",
                              preparing: "En preparación",
                              shipped: "Enviada",
                              delivered: "Entregada",
                            } as Record<string, string>
                          )[o.state]
                        }
                      </p>
                      <p>
                        {o.delivery.address}, {o.delivery.city}
                      </p>
                      <ul>
                        {o.items.flatMap((i, n) =>
                          (i.contents ?? []).map((l) => (
                            <li key={n + l.id}>
                              {i.quantity * l.quantity} × {l.name || l.id}
                              {l.unitPrice !== undefined &&
                                " · " + money(l.unitPrice) + " por unidad"}
                            </li>
                          )),
                        )}
                      </ul>
                      <strong>Total {money(o.amount / 100)}</strong>
                    </section>
                  ))}
              </details>
              {box.tajiri_test_charges.map((c) => (
                <p key={c.id}>
                  {date(c.created_at)} · {statuses[c.status]}
                </p>
              ))}
              {box.tajiri_test_charges.some((c) => c.status === "PENDING") && (
                <button
                  disabled={busy}
                  className="store-secondary-button"
                  onClick={() => void change(box.id, "refresh")}
                >
                  Consultar estado del pago
                </button>
              )}
              {box.state !== "cancelled" && (
                <>
                  <p>
                    Los cambios con menos de 72 horas se aplican a la entrega
                    siguiente. Las entregas pagadas conservan el importe
                    confirmado.
                  </p>
                  {personalReady && (
                    <SubscriptionEditor
                      key={box.revision}
                      id={box.id}
                      revision={box.revision}
                      items={box.changes.items ?? box.items}
                      options={options}
                      onSaved={async (text) => {
                        await reload();
                        setStatus(text);
                      }}
                    />
                  )}
                  <button
                    className="store-secondary-button"
                    disabled={busy}
                    onClick={() =>
                      change(
                        box.id,
                        box.state === "paused" || box.changes.state === "paused"
                          ? "resume"
                          : "pause",
                      )
                    }
                  >
                    {box.state === "paused" || box.changes.state === "paused"
                      ? "Reactivar suscripción"
                      : "Pausar suscripción"}
                  </button>
                  {box.state !== "paused" &&
                    box.retry_at !== "infinity" &&
                    new Date(box.due_at).getTime() <= new Date().getTime() && (
                      <button
                        disabled={busy}
                        className="store-primary-button"
                        onClick={() => void change(box.id, "pay")}
                      >
                        {box.method === "pse"
                          ? "Autorizar pago PSE"
                          : "Consultar o reintentar cobro"}
                      </button>
                    )}
                  <button
                    disabled={busy}
                    className="store-secondary-button"
                    onClick={() => void change(box.id, "cancel")}
                  >
                    Cancelar suscripción
                  </button>
                </>
              )}
            </article>
          ))}
          <button
            className="store-secondary-button"
            disabled={busy}
            onClick={() => void action(reload)}
          >
            Actualizar suscripciones
          </button>
        </div>
      </div>
      <p role="status">{status}</p>
    </>
  );
}
export default function StoreProfile() {
  const { ready, user } = useWorkspace();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace("/suscripciones/acceso");
  }, [ready, user, router]);
  if (!user) return <p role="status">Cargando cuenta…</p>;
  return (
    <section className="store-profile">
      <h1>
        Mi <em>perfil.</em>
      </h1>
      <CustomerProfile key={user.id} user={user} />
    </section>
  );
}
