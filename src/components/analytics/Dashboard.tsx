"use client";
import Reports from "./Reports";
import Calendar from "./Calendar";
import Products from "./Products";
import Packages from "./Packages";
import Orders from "./Orders";
import Customers from "./Customers";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { makeAnalyticsAPI, SessionExpiredError } from "./api";
import type { Summary, InstagramStatus } from "./api";
const fmt = (n: number) => new Intl.NumberFormat("es-CO").format(n);
const names: Record<string, string> = {
  "/campanas/chakula": "Chakula · campaña Meta",
  "/": "Inicio",
  "/productos": "Productos",
  "/nuestra-historia": "Nuestra historia",
  "/galeria": "Galería",
  "/portafolio": "Portafolio",
  "/blog": "Blog",
};
const label = (p: string) =>
  names[p] || p.replace("/campanas/", "").replace(/-/g, " ");
const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Ocurrió un error inesperado.";
// Do not mount the private UI in a document that has loaded a recording SDK.
function privateDocumentIsSafe() {
  const w = window as Window & {
    tajiriClarityLoaded?: boolean;
    tajiriGALoaded?: boolean;
    tajiriMetaLoaded?: boolean;
  };
  return !(w.tajiriClarityLoaded || w.tajiriGALoaded || w.tajiriMetaLoaded);
}
// The document's tracking state is established before mounting this route.
const subscribeToDocument = () => () => {};
const serverSnapshot = () => false;

type DashboardProps = { storeEnabled: boolean };
export default function Dashboard({ storeEnabled }: DashboardProps) {
  const safe = useSyncExternalStore(
    subscribeToDocument,
    privateDocumentIsSafe,
    serverSnapshot,
  );
  useEffect(() => {
    if (!privateDocumentIsSafe()) window.location.reload();
  }, []);
  return (
    <div data-clarity-mask="true">
      {safe ? (
        <PrivateDashboard storeEnabled={storeEnabled} />
      ) : (
        <p role="status">Preparando acceso privado…</p>
      )}
    </div>
  );
}
function PrivateDashboard({ storeEnabled }: DashboardProps) {
  const [section, setSection] = useState<
    | "stats"
    | "orders"
    | "customers"
    | "packages"
    | "products"
    | "calendar"
    | "commercial"
    | "production"
  >("stats");
  const [api] = useState(() =>
    makeAnalyticsAPI(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    ),
  );
  const [email, setEmail] = useState("");
  const [period, setPeriod] = useState(30);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ig, setIg] = useState<(InstagramStatus & { overdue: boolean }) | null>(
    null,
  );
  const expired = useCallback(() => {
    setEmail("");
    setSummary(null);
    setIg(null);
    setSection("stats");
    setError("Tu sesión ha caducado. Inicia sesión nuevamente.");
  }, []);
  async function refresh(days: number) {
    setBusy(true);
    setError("");
    setSummary(null);
    try {
      setSummary(await api.summary(days));
      try {
        const status = await api.instagramStatus();
        setIg({
          ...status,
          overdue:
            !!status.last_attempt &&
            Date.now() - Date.parse(status.last_attempt) > 3 * 3600000,
        });
      } catch (e) {
        setIg(null);
        if (e instanceof SessionExpiredError) throw e;
      }
    } catch (e) {
      if (e instanceof SessionExpiredError) expired();
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      setEmail(
        await api.login(
          String(form.get("email")),
          String(form.get("password")),
        ),
      );
      await refresh(period);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    try {
      await api.logout();
    } catch {
    } finally {
      setSummary(null);
      setIg(null);
      setEmail("");
      setSection("stats");
      setError("");
      setBusy(false);
    }
  }
  const max = Math.max(1, ...(summary?.days.map((d) => d.views) || []));
  const today = summary?.days.find((d) => d.day === summary?.today);
  return (
    <div className="tajiri-admin">
      <div className="ad-shell">
        <aside className="ad-side">
          <a className="ad-brand" href="/">
            Productos
            <br />
            <strong>TAJIRI®</strong>
          </a>
          <nav aria-label="Secciones de administración" className="ad-sections">
            {(
              [
                "stats",
                "commercial",
                "production",
                "orders",
                "customers",
                "products",
                "packages",
                "calendar",
              ] as const
            )
              .filter((item) => item === "stats" || (storeEnabled && email))
              .map((item) => (
                <button
                  key={item}
                  type="button"
                  className={"ad-nav " + (section === item ? "ad-active" : "")}
                  aria-current={section === item ? "page" : undefined}
                  onClick={() => setSection(item)}
                >
                  {
                    {
                      stats: "Estadísticas",
                      commercial: "Comercial",
                      production: "Producción",
                      orders: "Pedidos",
                      customers: "Clientes",
                      calendar: "Calendario",
                      products: "Productos",
                      packages: "Paquetes",
                    }[item]
                  }
                </button>
              ))}
          </nav>
          <a className="ad-back" href="/">
            ↗ Ver sitio público
          </a>
        </aside>
        <main className="ad-main">
          <header className="ad-top">
            TAJIRI / ADMINISTRACIÓN{" "}
            <div className="ad-account">
              {email && (
                <>
                  <span>{email}</span>
                  <button disabled={busy} onClick={logout}>
                    Cerrar sesión
                  </button>
                </>
              )}
            </div>
          </header>
          <section className="ad-content">
            {email &&
            storeEnabled &&
            (section === "commercial" || section === "production") ? (
              <Reports api={api} onExpired={expired} section={section} />
            ) : email && storeEnabled && section === "calendar" ? (
              <Calendar api={api} onExpired={expired} />
            ) : email && storeEnabled && section === "products" ? (
              <Products api={api} onExpired={expired} />
            ) : email && storeEnabled && section === "packages" ? (
              <Packages api={api} onExpired={expired} />
            ) : email && storeEnabled && section === "customers" ? (
              <Customers api={api} onExpired={expired} />
            ) : email && storeEnabled && section === "orders" ? (
              <Orders api={api} onExpired={expired} />
            ) : (
              <>
                <div className="ad-heading">
                  <div>
                    <h1>
                      {email ? "Estadísticas" : "Administración"}
                      <span>.</span>
                    </h1>
                    {email && (
                      <p>
                        Conoce cómo las personas descubren Productos TAJIRI®.
                      </p>
                    )}
                  </div>
                  {email && (
                    <div className="an-controls">
                      <label htmlFor="period">Periodo</label>
                      <select
                        id="period"
                        value={period}
                        disabled={busy}
                        onChange={(e) => {
                          const d = Number(e.target.value);
                          setPeriod(d);
                          void refresh(d);
                        }}
                      >
                        <option value={7}>Últimos 7 días</option>
                        <option value={30}>Últimos 30 días</option>
                        <option value={90}>Últimos 90 días</option>
                      </select>
                      <button
                        className="ad-secondary"
                        disabled={busy}
                        onClick={() => void refresh(period)}
                      >
                        Actualizar ↻
                      </button>
                    </div>
                  )}
                </div>
                {error && (
                  <p className="ad-message ad-error" role="alert">
                    {error}
                  </p>
                )}
                {!email ? (
                  <div className="ad-login">
                    <h2>Acceso privado</h2>
                    <p>Ingresa con tu cuenta autorizada de Supabase.</p>
                    <form method="post" onSubmit={login}>
                      <label>
                        Correo electrónico
                        <input
                          required
                          type="email"
                          name="email"
                          autoComplete="username"
                        />
                      </label>
                      <label>
                        Contraseña
                        <input
                          required
                          type="password"
                          name="password"
                          autoComplete="current-password"
                        />
                      </label>
                      <button className="ad-primary" disabled={busy}>
                        {busy ? "Ingresando…" : "Iniciar sesión"}
                      </button>
                    </form>
                    <noscript>
                      <p>Activa JavaScript para entrar al panel.</p>
                    </noscript>
                  </div>
                ) : busy ? (
                  <p role="status" className="ad-empty">
                    Consultando estadísticas…
                  </p>
                ) : summary ? (
                  <>
                    <div className="an-stats">
                      <article>
                        <span>ENTRADAS ESTIMADAS</span>
                        <strong>{fmt(summary.entries)}</strong>
                        <small>Sesiones aproximadas en el periodo</small>
                      </article>
                      <article>
                        <span>PÁGINAS VISTAS</span>
                        <strong>{fmt(summary.views)}</strong>
                        <small>Incluye las campañas de productos</small>
                      </article>
                      <article>
                        <span>ENTRADAS DE HOY</span>
                        <strong>{fmt(today?.entries || 0)}</strong>
                        <small>Hora de Colombia</small>
                      </article>
                    </div>
                    <div className="an-panel">
                      <div className="an-panel-heading">
                        <h2>Actividad diaria</h2>
                        <span>■ Páginas vistas</span>
                      </div>
                      <div
                        className="an-chart"
                        role="img"
                        aria-label={`Páginas vistas por día: ${summary.days.map((d) => `${d.day}: ${d.views}`).join(", ")}`}
                      >
                        <div className="an-bars">
                          {summary.days.map((d) => (
                            <div
                              key={d.day}
                              className="an-bar-slot"
                              title={`${d.day}: ${fmt(d.views)} vistas, ${fmt(d.entries)} entradas`}
                            >
                              <div
                                className="an-bar"
                                style={{
                                  height: `${d.views ? Math.max(2, (100 * d.views) / max) : 0}%`,
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        <div className="an-axis">
                          <span>{summary.days[0]?.day}</span>
                          <span>{summary.today}</span>
                        </div>
                      </div>
                    </div>
                    <div className="an-panel">
                      <div className="an-panel-heading">
                        <h2>Páginas más visitadas</h2>
                        <span>Vistas en el periodo</span>
                      </div>
                      {summary.pages.length ? (
                        <div className="an-pages">
                          {summary.pages.map((p) => (
                            <div className="an-page" key={p.path}>
                              <div>
                                <strong>{label(p.path)}</strong>
                                <small>{p.path}</small>
                              </div>
                              <div className="an-track">
                                <i
                                  style={{
                                    width: `${(100 * p.views) / Math.max(1, summary.pages[0].views)}%`,
                                  }}
                                />
                              </div>
                              <b>{fmt(p.views)}</b>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="an-note">
                          Todavía no hay visitas registradas en este periodo.
                        </p>
                      )}
                    </div>
                    <div className="an-panel">
                      <div className="an-panel-heading">
                        <h2>Estado de Instagram</h2>
                        <span>Sincronización del Blog</span>
                      </div>
                      {ig ? (
                        <>
                          <p className="an-note">
                            <strong>
                              {ig.status === "ready"
                                ? "Última consulta correcta"
                                : ig.status === "reauthorize"
                                  ? "Requiere nueva autorización"
                                  : ig.status === "pending"
                                    ? "Pendiente de activar"
                                    : "Revisar sincronización"}
                            </strong>
                            {ig.error_code ? ` · ${ig.error_code}` : ""}
                          </p>
                          <p>Publicaciones de respaldo: {ig.count}</p>
                          <p>
                            Última sincronización:{" "}
                            {ig.last_sync
                              ? new Date(ig.last_sync).toLocaleString("es-CO", {
                                  timeZone: "America/Bogota",
                                })
                              : "Sin sincronizar"}
                          </p>
                          <p>
                            Último intento:{" "}
                            {ig.last_attempt
                              ? new Date(ig.last_attempt).toLocaleString(
                                  "es-CO",
                                  { timeZone: "America/Bogota" },
                                )
                              : "Sin intentar"}
                          </p>
                          <p>
                            Última renovación:{" "}
                            {ig.last_renewal
                              ? new Date(ig.last_renewal).toLocaleString(
                                  "es-CO",
                                  { timeZone: "America/Bogota" },
                                )
                              : "Por comprobar"}
                          </p>
                          <p>
                            Vencimiento informado por Meta:{" "}
                            {ig.expires_at
                              ? new Date(ig.expires_at).toLocaleString(
                                  "es-CO",
                                  { timeZone: "America/Bogota" },
                                )
                              : "Desconocido hasta renovar"}
                          </p>
                          {ig.overdue && (
                            <p role="alert">
                              No se ha ejecutado la sincronización
                              recientemente. Revisa Cron en Supabase.
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="an-note">
                          Estado no disponible. Comprueba la configuración de
                          Supabase.
                        </p>
                      )}
                    </div>
                    <p className="an-note">
                      Datos agregados desde la activación. Las entradas son
                      aproximaciones por pestaña e inactividad de 30 minutos
                      entre páginas; no representan personas únicas. Los
                      bloqueadores, bots y visitas de prueba pueden afectar los
                      recuentos.
                    </p>
                  </>
                ) : null}
              </>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
