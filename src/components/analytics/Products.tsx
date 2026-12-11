"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  money,
  seedProducts,
  type CatalogProduct,
  type ProductVariant,
} from "../store/store-data";
import { SessionExpiredError, type makeAnalyticsAPI } from "./api";

function newProduct(): CatalogProduct {
  const id = "producto-" + crypto.randomUUID();
  return {
    id,
    revision: 0,
    name: "",
    category: "",
    description: "",
    image: "",
    archived: false,
    variants: [{ id: id + "-v1", label: "", price: 0 }],
  };
}

function ProductForm({
  product,
  busy,
  onSave,
  onCancel,
}: {
  product: CatalogProduct;
  busy: boolean;
  onSave: (product: CatalogProduct) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(product);
  const [customPhoto, setCustomPhoto] = useState(
    product.image.startsWith("https://"),
  );
  function update(fields: Partial<CatalogProduct>) {
    setDraft((current) => ({ ...current, ...fields }));
  }
  function variant(index: number, fields: Partial<ProductVariant>) {
    update({
      variants: draft.variants.map((v, i) =>
        i === index ? { ...v, ...fields } : v,
      ),
    });
  }
  const adding = !product.name;
  return (
    <form
      className="admin-package-form admin-product-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <h2>{adding ? "Nuevo producto" : "Editar producto"}</h2>
      <fieldset disabled={busy}>
        <label>
          Nombre del producto
          <input
            autoFocus
            required
            maxLength={80}
            value={draft.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label>
          Categoría
          <input
            required
            maxLength={60}
            value={draft.category}
            onChange={(e) => update({ category: e.target.value })}
          />
        </label>
        <label>
          Descripción
          <textarea
            required
            rows={3}
            maxLength={1000}
            value={draft.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        <label>
          Foto del producto
          <select
            required
            value={customPhoto ? "url" : draft.image}
            onChange={(e) => {
              const custom = e.target.value === "url";
              setCustomPhoto(custom);
              update({ image: custom ? "" : e.target.value });
            }}
          >
            <option value="">Seleccionar foto</option>
            {seedProducts.map((p) => (
              <option key={p.id} value={p.image}>
                {p.name}
              </option>
            ))}
            <option value="url">Usar otra imagen por URL</option>
          </select>
        </label>
        {customPhoto && (
          <label>
            URL pública de la foto
            <input
              type="url"
              pattern="https://.+"
              placeholder="https://…"
              required
              maxLength={2048}
              value={draft.image}
              onChange={(e) => update({ image: e.target.value })}
            />
          </label>
        )}
        <div>
          <h3>Presentaciones y precios</h3>
          {draft.variants.map((v, i) => (
            <div key={v.id} className="product-variant">
              <label>
                Presentación {i + 1}
                <input
                  placeholder="Unidad"
                  maxLength={60}
                  value={v.label}
                  onChange={(e) => variant(i, { label: e.target.value })}
                />
              </label>
              <label>
                Precio en COP
                <input
                  required
                  type="number"
                  min={1}
                  max={99999999}
                  step={1}
                  value={v.price || ""}
                  onChange={(e) =>
                    variant(i, { price: e.target.valueAsNumber || 0 })
                  }
                />
              </label>
            </div>
          ))}
          {draft.variants.length < 20 && (
            <button
              type="button"
              className="ad-secondary"
              onClick={() =>
                update({
                  variants: [
                    ...draft.variants,
                    {
                      id: draft.id + "-v" + (draft.variants.length + 1),
                      label: "",
                      price: 0,
                    },
                  ],
                })
              }
            >
              Añadir presentación
            </button>
          )}
          {draft.variants.length > product.variants.length && (
            <button
              type="button"
              className="ad-secondary"
              onClick={() => update({ variants: draft.variants.slice(0, -1) })}
            >
              Quitar última presentación
            </button>
          )}
        </div>
        <div className="ad-toolbar">
          <button className="ad-primary">Guardar producto</button>
          <button type="button" className="ad-secondary" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export default function Products({
  api,
  onExpired,
}: {
  api: ReturnType<typeof makeAnalyticsAPI>;
  onExpired: () => void;
}) {
  const [rows, setRows] = useState<CatalogProduct[] | null>(null);
  const [editing, setEditing] = useState<CatalogProduct | null>(null);
  const [retiring, setRetiring] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let live = true;
    api
      .catalog()
      .then((data) => {
        if (live) setRows(data.products);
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
    setEditing(null);
    setRetiring("");
    setError("");
    setRows(null);
    setRefresh((n) => n + 1);
  }
  async function save(product: CatalogProduct) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    const previous = rows?.find((p) => p.id === product.id);
    try {
      await api.changeProduct(previous ? "PATCH" : "POST", product);
      setNotice(
        product.archived
          ? "Producto retirado del catálogo."
          : previous?.archived
            ? "Producto publicado de nuevo."
            : "Producto guardado.",
      );
      reload();
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else
        setError(
          e instanceof Error ? e.message : "No se pudo guardar el producto.",
        );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function edit(p: CatalogProduct) {
    setNotice("");
    setError("");
    setRetiring("");
    setEditing(p);
  }
  return (
    <section aria-label="Administrar productos">
      <div className="ad-heading">
        <div>
          <h1>
            Productos<span>.</span>
          </h1>
          <p>
            Gestiona los productos disponibles para armar paquetes de
            suscripción.
          </p>
        </div>
        <div className="ad-toolbar">
          <button className="ad-secondary" disabled={busy} onClick={reload}>
            Actualizar
          </button>
          {!editing && (
            <button
              className="ad-primary"
              disabled={!rows || busy}
              onClick={() => edit(newProduct())}
            >
              Crear producto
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
      {editing ? (
        <ProductForm
          key={editing.id}
          product={editing}
          busy={busy}
          onSave={save}
          onCancel={() => {
            setEditing(null);
            setError("");
          }}
        />
      ) : !rows ? (
        !error && <p role="status">Cargando productos…</p>
      ) : (
        <div className="order-list">
          {rows.map((p) => (
            <article className="order-card admin-product-card" key={p.id}>
              <header>
                <Image
                  src={p.image}
                  unoptimized={p.image.startsWith("https://")}
                  width={76}
                  height={76}
                  alt=""
                />
                <span
                  className={
                    "order-state " +
                    (p.archived ? "customer-cancelled" : "customer-active")
                  }
                >
                  {p.archived ? "Retirado" : "Publicado"}
                </span>
              </header>
              <div>
                <small>{p.category}</small>
                <h2>{p.name}</h2>
                <p>{p.description}</p>
              </div>
              <dl>
                {p.variants.map((v) => (
                  <div key={v.id}>
                    <dt>{v.label || "Unidad"}</dt>
                    <dd>{money(v.price)}</dd>
                  </div>
                ))}
              </dl>
              {retiring === p.id ? (
                <>
                  <p>
                    ¿Retirar «{p.name}»? Los paquetes que lo incluyen dejarán de
                    estar disponibles para nuevas compras.
                  </p>
                  <div className="ad-toolbar">
                    <button
                      className="ad-danger"
                      disabled={busy}
                      onClick={() => save({ ...p, archived: true })}
                    >
                      Confirmar retiro
                    </button>
                    <button
                      className="ad-secondary"
                      disabled={busy}
                      onClick={() => setRetiring("")}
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
                    onClick={() => edit(p)}
                  >
                    Editar
                  </button>
                  <button
                    className="ad-secondary"
                    disabled={busy}
                    onClick={() =>
                      p.archived
                        ? save({ ...p, archived: false })
                        : setRetiring(p.id)
                    }
                  >
                    {p.archived ? "Volver a publicar" : "Retirar"}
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
