"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { account, message } from "./account";
import { useWorkspace } from "./Workspace";
export default function Recovery() {
  const { user, ready } = useWorkspace();
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setBusy(true);
    setStatus("");
    try {
      const result = user
        ? await account().auth.updateUser({
            password: String(fields.get("password")),
          })
        : await account().auth.resetPasswordForEmail(
            String(fields.get("email")).trim(),
            { redirectTo: location.origin + "/suscripciones/recuperar" },
          );
      if (result.error) throw result.error;
      setDone(!!user);
      setStatus(
        user
          ? "Contraseña actualizada."
          : "Si el correo está registrado, recibirás un enlace para cambiar tu contraseña.",
      );
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="store-section">
      <div className="access-panel">
        <h1>{user ? "Cambiar contraseña" : "Recuperar contraseña"}</h1>
        {!ready ? (
          <p>Cargando cuenta…</p>
        ) : (
          !done && (
            <form className="access-form" onSubmit={submit}>
              {user ? (
                <label>
                  Nueva contraseña
                  <input
                    required
                    minLength={8}
                    type="password"
                    name="password"
                    autoComplete="new-password"
                  />
                </label>
              ) : (
                <label>
                  Correo registrado
                  <input
                    required
                    name="email"
                    type="email"
                    autoComplete="email"
                  />
                </label>
              )}
              <button className="store-primary-button" disabled={busy}>
                {user ? "Guardar contraseña" : "Enviar enlace"}
              </button>
            </form>
          )
        )}
        <p role="status">{status}</p>
        <Link href={user ? "/suscripciones/perfil" : "/suscripciones/acceso"}>
          {user ? "Volver a mi perfil" : "Volver al acceso"}
        </Link>
      </div>
    </section>
  );
}
