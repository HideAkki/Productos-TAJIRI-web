"use client";
import { subscriptionIdentity } from "@/lib/store/identity";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  money,
  packageContents,
  priceOf,
  productFor,
  productOptions,
  availablePack,
  type StoreProduct,
  type CatalogPackage,
} from "../store/store-data";
import { SessionExpiredError, type makeAnalyticsAPI } from "./api";

type Editor = { pack: CatalogPackage; creating: boolean };

export default function Packages({
  api,
  onExpired,
}: {
  api: ReturnType<typeof makeAnalyticsAPI>;
  onExpired: () => void;
}) {
  const [options, setOptions] = useState<StoreProduct[]>([]);
  const [packages, setPackages] = useState<CatalogPackage[] | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const lock = useRef(false);

  useEffect(() => {
    let live = true;
    api
      .catalog()
      .then((rows) => {
        if (live) {
          setOptions(productOptions(rows.products));
          setPackages(rows.packages);
        }
      })
      .catch((e) => {
        if (!live) return;
        if (e instanceof SessionExpiredError) onExpired();
        else setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [api, onExpired, refresh]);
  function reload() {
    setPackages(null);
    setEditor(null);
    setRemoving(null);
    setError("");
    setRefresh((n) => n + 1);
  }
  function edit(pack?: CatalogPackage) {
    setNotice("");
    setError("");
    setRemoving(null);
    setEditor({
      pack: pack ?? {
        id: "casa-" + crypto.randomUUID(),
        name: "",
        revision: 0,
        contents: [],
      },
      creating: !pack,
    });
  }
  async function change(
    method: "POST" | "PATCH" | "DELETE",
    pack: CatalogPackage,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await api.changePackage(method, pack);
      setNotice(
        method === "DELETE"
          ? "Paquete eliminado del catálogo."
          : "Paquete guardado en el catálogo.",
      );
      reload();
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else
        setError(
          e instanceof Error ? e.message : "No se pudo actualizar el paquete.",
        );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    try {
      const pack = {
        ...editor.pack,
        name: editor.pack.name.trim(),
        contents: packageContents(editor.pack.contents, options),
      };
      if (!pack.name || pack.name.length > 80)
        throw Error("Escribe un nombre de hasta 80 caracteres.");
      void change(editor.creating ? "POST" : "PATCH", pack);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Revisa los datos del paquete.",
      );
    }
  }
  let total: number | null = null;
  if (editor) {
    try {
      total = priceOf(editor.pack.contents, options);
    } catch {
      /* Se valida también al guardar. */
    }
  }
  return (
    <section aria-label="Administrar paquetes">
      <div className="ad-heading">
        <div>
          <h1>
            Paquetes<span>.</span>
          </h1>
          <p>Gestiona los paquetes de la casa que aparecen en {subscriptionIdentity}.</p>
        </div>
        <div className="ad-toolbar">
          <button className="ad-secondary" disabled={busy} onClick={reload}>
            Actualizar
          </button>
          {!editor && (
            <button
              className="ad-primary"
              disabled={!packages || busy}
              onClick={() => edit()}
            >
              Crear paquete
            </button>
          )}
        </div>
      </div>
      {notice && (
        <p className="ad-message" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="ad-message ad-error" role="alert">
          {error}
        </p>
      )}
      {editor ? (
        <form className="admin-package-form" onSubmit={save}>
          <h2>{editor.creating ? "Nuevo paquete" : "Editar paquete"}</h2>
          <fieldset disabled={busy}>
            <label>
              Nombre del paquete
              <input
                required
                autoFocus
                maxLength={80}
                value={editor.pack.name}
                onChange={(e) =>
                  setEditor({
                    ...editor,
                    pack: { ...editor.pack, name: e.target.value },
                  })
                }
              />
            </label>
            <p>
              Indica cuántas unidades de cada presentación incluye el paquete.
            </p>
            <div className="admin-package-products">
              {options
                .filter(
                  (p) =>
                    !p.archived ||
                    editor.pack.contents.some((l) => l.id === p.id),
                )
                .map((product) => (
                  <label key={product.id}>
                    <span>
                      {product.name}
                      {product.archived && " (retirado)"}
                      <small>{money(product.price)} por unidad</small>
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      aria-label={"Unidades de " + product.name}
                      value={
                        editor.pack.contents.find((l) => l.id === product.id)
                          ?.quantity ?? ""
                      }
                      placeholder="0"
                      onChange={(e) => {
                        const contents = editor.pack.contents.filter(
                          (l) => l.id !== product.id,
                        );
                        if (e.target.value !== "")
                          contents.push({
                            id: product.id,
                            quantity: e.target.valueAsNumber,
                          });
                        setEditor({
                          ...editor,
                          pack: {
                            ...editor.pack,
                            contents: contents.filter((l) => l.quantity !== 0),
                          },
                        });
                      }}
                    />
                  </label>
                ))}
            </div>
            <strong>
              Total por paquete ·{" "}
              {total === null ? "Revisa las cantidades" : money(total)}
            </strong>
            <div className="ad-toolbar">
              <button className="ad-primary" disabled={busy}>
                Guardar paquete
              </button>
              <button
                className="ad-secondary"
                type="button"
                onClick={() => {
                  setEditor(null);
                  setError("");
                }}
              >
                Cancelar
              </button>
            </div>
          </fieldset>
        </form>
      ) : !packages ? (
        !error && (
          <p className="ad-empty" role="status">
            Cargando paquetes…
          </p>
        )
      ) : packages.length === 0 ? (
        <p className="ad-empty">Todavía no hay paquetes de la casa.</p>
      ) : (
        <div className="order-list">
          {packages.map((pack) => (
            <article className="order-card" key={pack.id}>
              <h2>{pack.name}</h2>
              <strong>
                {money(priceOf(pack.contents, options))} por paquete
              </strong>
              {!availablePack(pack, options) && (
                <p>Oculto en la tienda porque incluye un producto retirado.</p>
              )}
              <ul>
                {pack.contents.map((line) => (
                  <li key={line.id}>
                    {line.quantity} × {productFor(line.id, options).name}
                  </li>
                ))}
              </ul>
              {removing === pack.id ? (
                <>
                  <p>¿Eliminar «{pack.name}» del catálogo público?</p>
                  <div className="ad-toolbar">
                    <button
                      className="ad-danger"
                      disabled={busy}
                      onClick={() => void change("DELETE", pack)}
                    >
                      Confirmar eliminación
                    </button>
                    <button
                      className="ad-secondary"
                      disabled={busy}
                      onClick={() => setRemoving(null)}
                    >
                      Cancelar
                    </button>
                  </div>
                </>
              ) : (
                <div className="ad-toolbar">
                  <button
                    className="ad-secondary"
                    disabled={busy}
                    onClick={() => edit(pack)}
                  >
                    Editar
                  </button>
                  <button
                    className="ad-secondary"
                    disabled={busy}
                    onClick={() => {
                      setNotice("");
                      setError("");
                      setRemoving(pack.id);
                    }}
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
