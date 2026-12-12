"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { PackageOpen, Package, Truck, UserRound } from "lucide-react";
import { subscriptionIdentity } from "@/lib/store/identity";
import type { User } from "@supabase/supabase-js";
import { account, storeRequest, message } from "./account";
import DeliveryFields from "./DeliveryFields";
import SubscriptionEditor from "./SubscriptionEditor";
import { bogotaToday, covered, dayLabel, minimumDelivery } from "./fulfillment";
import { type SubscriptionItem } from "./subscription-items";
import { deliveryFromForm, type Delivery } from "./delivery";
import { frequencyLabel, type Frequency } from "./frequency";
import SignOutButton from "./SignOutButton";
import { useWorkspace } from "./Workspace";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  money,
  availablePack,
  priceOf,
  productFor,
  findProduct,
} from "./store-data";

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

const deliveryStates: Record<string, string> = {
  pending: "Por preparar",
  preparing: "En preparación",
  shipped: "En camino",
  delivered: "Entregada",
};
const sections = [
  { label: "Suscripciones", icon: Package },
  { label: "Entregas", icon: Truck },
  { label: "Mis paquetes", icon: PackageOpen },
  { label: "Mi cuenta", icon: UserRound },
] as const;

function ClubSummary({
  user,
  boxes,
  loaded,
  failed,
}: {
  user: User;
  boxes: Box[];
  loaded: boolean;
  failed: boolean;
}) {
  const { options } = useWorkspace();
  const [today, setToday] = useState(bogotaToday);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(bogotaToday()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const name =
    typeof user.user_metadata.name === "string"
      ? user.user_metadata.name.trim()
      : "";
  const since = new Date(user.created_at).toLocaleDateString("es-CO", {
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  });
  const active = boxes.filter((box) => box.state === "active");
  const paid = boxes
    .flatMap((box) => box.tajiri_test_orders)
    .filter(
      (o) =>
        o.state !== "delivered" && o.delivery_day && o.delivery_day >= today,
    )
    .sort((a, b) => a.delivery_day!.localeCompare(b.delivery_day!))[0];
  const planned = active
    .filter((box) => box.delivery_day >= today)
    .sort((a, b) => a.delivery_day.localeCompare(b.delivery_day))[0];
  const next =
    paid?.delivery_day &&
    (!planned || paid.delivery_day <= planned.delivery_day)
      ? paid
      : planned;
  const day = next?.delivery_day;
  const remaining = day ? (Date.parse(day) - Date.parse(today)) / 86400000 : 0;
  const lines = next?.items.flatMap((item) => item.contents ?? []) ?? [];
  const pictures = [
    ...new Set(
      lines
        .map((line) => findProduct(line.id, options)?.image)
        .filter((src): src is string => !!src),
    ),
  ].slice(0, 3);
  return (
    <>
      <header className="club-greeting">
        <div>
          <p className="store-eyebrow">Mi Club</p>
          <h1>
            Hola
            {name && (
              <>
                , <em>{name.split(/\s+/)[0]}</em>
              </>
            )}
            .
          </h1>
        </div>
        {loaded && active.length > 0 && (
          <span>
            {active.length === 1
              ? "1 suscripción activa"
              : active.length + " suscripciones activas"}
          </span>
        )}
      </header>
      <div className="club-overview">
        <article className="club-pass" aria-label="Tarjeta de miembro">
          <strong>{subscriptionIdentity}</strong>
          <div>
            <h2>{name || user.email}</h2>
            <p>Miembro desde {since}</p>
          </div>
          <small>
            N.º {user.id.replaceAll("-", "").slice(0, 12).toUpperCase()}
          </small>
        </article>
        <article className="club-next">
          {!loaded ? (
            <p role="status">
              {failed
                ? "No se pudieron consultar tus entregas."
                : "Consultando tus entregas…"}
            </p>
          ) : next && day ? (
            <>
              <div className="club-next-head">
                <span className="store-eyebrow">Próxima entrega</span>
                <strong>
                  {remaining === 0
                    ? "Hoy"
                    : remaining === 1
                      ? "Mañana"
                      : "En " + remaining + " días"}
                </strong>
              </div>
              <h2>{dayLabel(day)}</h2>
              <p>
                {next.delivery.address}, {next.delivery.city}
              </p>
              <div className="club-shipment">
                {pictures.length > 0 && (
                  <div>
                    {pictures.map((src) => (
                      <Image
                        key={src}
                        src={src}
                        width={52}
                        height={52}
                        unoptimized={src.startsWith("https://")}
                        alt=""
                      />
                    ))}
                  </div>
                )}
                <div>
                  <strong>
                    {next.items
                      .map((i) => i.quantity + " × " + i.name)
                      .join(", ")}
                  </strong>
                  <p>
                    {money(next.amount / 100)} ·{" "}
                    {"method" in next
                      ? "Por cobrar · " + frequencyLabel(next)
                      : "Pagada · " + deliveryStates[next.state]}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="club-empty">
              <div>
                <h2>
                  {boxes.length
                    ? "Sin entregas programadas"
                    : "Tu primer paquete"}
                </h2>
                <p>
                  {boxes.length
                    ? "Consulta el estado de tus suscripciones."
                    : "Elige tus productos y decide cada cuánto recibirlos."}
                </p>
                <Link href="/suscripciones/paquetes">
                  {boxes.length ? "Explorar paquetes" : "Elegir mi paquete"} →
                </Link>
              </div>
              <Image
                src="/campanas/yogurt-griego/assets/desayuno.webp"
                alt="Yogur griego de Tajiri"
                width={210}
                height={250}
              />
            </div>
          )}
        </article>
      </div>
    </>
  );
}
function DeliveryHistory({ boxes }: { boxes: Box[] }) {
  const orders = boxes
    .flatMap((b) => b.tajiri_test_orders)
    .sort((a, b) =>
      (b.delivery_day ?? b.created_at).localeCompare(
        a.delivery_day ?? a.created_at,
      ),
    );
  return (
    <section className="store-profile-main">
      <h2>Mis entregas</h2>
      {!orders.length && <p>Aún no hay entregas pagadas.</p>}
      {orders.map((o) => (
        <article className="store-profile-card store-fields" key={o.id}>
          <h3>
            {o.delivery_day
              ? dayLabel(o.delivery_day)
              : "Pedido del " + date(o.created_at)}
          </h3>
          <p>Pagada · {deliveryStates[o.state]}</p>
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
        </article>
      ))}
    </section>
  );
}

function CustomerProfile({ user }: { user: User }) {
  const { options, personal, personalReady, addPack, openCart } =
    useWorkspace();
  const [section, setSection] = useState<string>("Suscripciones");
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
      <ClubSummary
        user={user}
        boxes={boxes}
        loaded={loaded}
        failed={!!status}
      />
      <nav className="club-nav" aria-label="Mi Club">
        {sections.map(({ label, icon: Icon }) => (
          <button
            type="button"
            key={label}
            aria-pressed={section === label}
            onClick={() => setSection(label)}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <p role="status">{status}</p>
      {section === "Entregas" && loaded && <DeliveryHistory boxes={boxes} />}
      <section hidden={section !== "Mi cuenta"}>
        <div className="profile-account">
          <span>{user.email}</span>
          <Link href="/suscripciones/recuperar">Cambiar contraseña</Link>
          <SignOutButton disabled={busy} />
        </div>

        <form className="store-profile-card store-fields" onSubmit={save}>
          <h2>Datos de entrega</h2>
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
      </section>
      <div hidden={section !== "Mis paquetes"}>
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
      </div>
      <div hidden={section !== "Suscripciones"}>
        <div className="store-profile-main">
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
        </div>
      </div>
      {(section === "Suscripciones" || section === "Entregas") && (
        <button
          className="store-secondary-button club-refresh"
          disabled={busy}
          onClick={() => void action(reload)}
        >
          Actualizar suscripciones
        </button>
      )}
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
      <CustomerProfile key={user.id} user={user} />
    </section>
  );
}
