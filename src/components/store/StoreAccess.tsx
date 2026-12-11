"use client";
import Image from "next/image";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { selectedFrequency } from "./frequency";
import DeliveryFields from "./DeliveryFields";
import { deliveryFromForm } from "./delivery";
import { subscriptionIdentity } from "@/lib/store/identity";
import { products } from "../products/products";
import { account, message } from "./account";
import { useWorkspace } from "./Workspace";

const accessPhotos: Record<(typeof products)[number]["slug"], string> = {
  "chakula-cacao": "editorial",
  "chakula-cafe": "taza-cotidiana",
  "imara-asili": "mesa",
  "yogurt-griego": "desayuno",
  "yogurt-griego-bebible": "mesa",
  "su-kukayo": "mesa-artesanal",
  "masa-arepas": "arepas-doradas",
  "sara-dulce": "producto",
  leactiva: "cotidiana",
};

const lastProductKey = "tj-access-last-product";
let lastProduct = "";

function AccessPhoto() {
  const [product, setProduct] = useState<(typeof products)[number] | null>(
    null,
  );
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let previous = lastProduct;
      try {
        previous = localStorage.getItem(lastProductKey) ?? previous;
      } catch {
        // Keep rotating within this visit if browser storage is unavailable.
      }
      const index = products.findIndex((item) => item.slug === previous);
      const next =
        products[
          index < 0
            ? Math.floor(Math.random() * products.length)
            : (index + 1) % products.length
        ];
      lastProduct = next.slug;
      try {
        localStorage.setItem(lastProductKey, next.slug);
      } catch {
        // The in-memory selection still works between routes.
      }
      setProduct(next);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const [name, ...detail] = product?.name.split(" ") ?? [];
  return (
    <figure className="access-photo">
      {product && (
        <>
          <Image
            src={`/campanas/${product.slug}/assets/${accessPhotos[product.slug]}.webp`}
            alt=""
            fill
            sizes="(max-width: 740px) 100vw, (max-width: 1200px) 48vw, 550px"
          />
          <figcaption>
            {name}
            {detail.length > 0 && (
              <>
                {" "}
                <em>{detail.join(" ")}</em>
              </>
            )}
          </figcaption>
        </>
      )}
    </figure>
  );
}

function Login() {
  const [creating, setCreating] = useState(false);
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const email = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    const form = new FormData(e.currentTarget);
    const credentials = {
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    };
    try {
      const result = creating
        ? await account().auth.signUp({
            ...credentials,
            options: { data: deliveryFromForm(form) },
          })
        : await account().auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (!result.data.session)
        setFeedback({
          text: "Revisa tu correo para confirmar la cuenta.",
          error: false,
        });
    } catch (err) {
      setFeedback({ text: message(err), error: true });
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setCreating(!creating);
    setVisible(false);
    setFeedback(null);
    email.current?.focus();
  }

  return (
    <div className="access-panel">
      <div className="access-heading">
        <p className="store-eyebrow">{subscriptionIdentity}</p>
        <h1>
          {creating ? (
            <>
              Crea tu <em>cuenta.</em>
            </>
          ) : (
            <>
              Inicia <em>sesión.</em>
            </>
          )}
        </h1>
        <p>
          {creating
            ? "Registra tus datos de contacto y la dirección donde quieres recibir tus paquetes."
            : "Inicia sesión para ver tus paquetes y gestionar tus entregas."}
        </p>
      </div>
      <form className="access-form" onSubmit={submit}>
        {creating && <DeliveryFields />}
        <label htmlFor="access-email">Correo electrónico</label>
        <input
          id="access-email"
          required
          type="email"
          name="email"
          autoComplete={creating ? "email" : "username"}
          ref={email}
          placeholder="tu@correo.com"
        />
        <label htmlFor="access-password">Contraseña</label>
        <div className="access-password">
          <input
            key={creating ? "new" : "current"}
            id="access-password"
            required
            type={visible ? "text" : "password"}
            name="password"
            autoComplete={creating ? "new-password" : "current-password"}
          />
          <button
            type="button"
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        {feedback && (
          <p
            className="access-feedback"
            data-error={feedback.error}
            role={feedback.error ? "alert" : "status"}
          >
            {feedback.text}
          </p>
        )}
        <button
          type="submit"
          className="store-primary-button access-submit"
          disabled={busy}
        >
          {busy ? "Un momento…" : creating ? "Crear cuenta" : "Iniciar sesión"}{" "}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      {!creating && (
        <a className="store-text-button" href="/suscripciones/recuperar">
          Olvidé mi contraseña
        </a>
      )}
      <p className="access-switch">
        {creating ? "¿Ya tienes cuenta?" : "¿Aún no tienes cuenta?"}{" "}
        <button type="button" disabled={busy} onClick={switchMode}>
          {creating ? "Iniciar sesión" : "Crear cuenta"}
        </button>
      </p>
    </div>
  );
}
export default function StoreAccess() {
  const { user, ready } = useWorkspace();
  const router = useRouter();
  useEffect(() => {
    if (!user) return;
    const query = new URLSearchParams(location.search);
    const back = query.get("volver");
    router.replace(
      back === "pago"
        ? `/suscripciones/pago?metodo=${query.get("metodo") === "pse" ? "pse" : "card"}&frecuencia=${selectedFrequency(query.get("frecuencia"))}`
        : back === "crear"
          ? "/suscripciones/paquetes/crear"
          : back === "carrito"
            ? "/suscripciones/paquetes?carrito=1"
            : "/suscripciones/perfil",
    );
  }, [user, router]);
  return (
    <section className="store-access">
      <div className="access-layout">
        {!ready || user ? (
          <div className="access-panel">
            <p role="status">Cargando cuenta…</p>
          </div>
        ) : (
          <Login />
        )}
        {ready && !user ? (
          <AccessPhoto />
        ) : (
          <div className="access-photo" aria-hidden="true" />
        )}
      </div>
    </section>
  );
}
