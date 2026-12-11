"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Minus,
  Plus,
  X,
  PackageOpen,
  Check,
} from "lucide-react";
import {
  money,
  priceOf,
  productFor,
  type StoreProduct,
  type StorePackage,
} from "./store-data";
import { adjust, useWorkspace } from "./Workspace";
import { message } from "./account";

const notes: Record<StoreProduct["slug"], string> = {
  "chakula-cacao":
    "Para una malteada de cacao, mezcla una parte de Chakula con dos de leche. Puedes servirla fría, caliente o frappé.",
  "chakula-cafe":
    "Mezcla una parte del extracto de café con dos de leche para preparar una malteada cremosa.",
  "imara-asili":
    "Suero costeño artesanal con leche de búfala, textura cremosa y un toque ligeramente ácido. Acompaña arepas y platos de la cocina colombiana.",
  "yogurt-griego":
    "Un yogurt espeso de cuchara. Disfrútalo solo, con fruta o con un topping crocante.",
  "yogurt-griego-bebible":
    "Una versión artesanal de textura suave y fluida, en botella individual para llevar.",
  "su-kukayo":
    "Inspirado en el cucayo colombiano. El arroz tostado aporta un contraste crocante al yogurt y a otras preparaciones.",
  "masa-arepas":
    "Masa artesanal de maíz con linaza, lista para formar y cocinar tus arepas en casa.",
  "sara-dulce":
    "Una golosina inspirada en la cañanga tradicional. Combina maíz tostado y molido con azúcar y limón.",
  leactiva:
    "Bebida artesanal con burbujas y cuatro sabores botánicos: hierbabuena, manzanilla, limonaria y orégano.",
};
function Photo({ product, sizes }: { product: StoreProduct; sizes: string }) {
  return (
    <div className={"ingredient-photo tone-" + product.tone}>
      <Image
        src={product.image}
        unoptimized={product.image.startsWith("https://")}
        alt={product.name}
        fill
        sizes={sizes}
        className={product.motion === "chakula" ? "cutout" : ""}
      />
    </div>
  );
}
type ProductSelection = {
  product: StoreProduct;
  onSelect: (product: StoreProduct) => void;
};
function Picker({ product, onSelect }: ProductSelection) {
  const { draft, setDraft, options } = useWorkspace();
  const quantity =
    draft.contents.find((l) => l.id === product.id)?.quantity || 0;
  const change = (n: number) =>
    setDraft({ ...draft, contents: adjust(draft.contents, product.id, n) });
  return (
    <>
      <div className="ingredient-price">
        {(product.label ||
          options.some(
            (p) => p.slug === product.slug && p.id !== product.id,
          )) && (
          <label>
            Presentación
            <select
              value={product.id}
              onChange={(e) => onSelect(productFor(e.target.value, options))}
            >
              {options
                .filter((p) => p.slug === product.slug)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.label || "Unidad"}
                  </option>
                ))}
            </select>
          </label>
        )}
        <strong>{money(product.price)}</strong>
      </div>
      {quantity ? (
        <div className="picker-active">
          <span>En tu paquete</span>
          <div className="stepper">
            <button
              onClick={() => change(quantity - 1)}
              aria-label={"Quitar una unidad de " + product.name}
            >
              <Minus size={15} />
            </button>
            <output aria-label={"Unidades de " + product.name}>
              {quantity}
            </output>
            <button
              onClick={() => change(quantity + 1)}
              aria-label={"Sumar una unidad de " + product.name}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      ) : (
        <button className="ingredient-add" onClick={() => change(1)}>
          <Plus size={16} /> Incluir en mi paquete
        </button>
      )}
    </>
  );
}
function ProductDetail({
  product,
  onSelect,
  onClose,
}: ProductSelection & {
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="ingredient-detail"
      onClose={onClose}
      aria-labelledby="ingredient-title"
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="detail-layout">
        <button
          className="store-icon detail-close"
          aria-label="Cerrar ficha"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <Photo product={product} sizes="(max-width:650px) 90vw, 350px" />
        <div className="detail-copy">
          <span className="store-eyebrow">{product.category}</span>
          <h2 id="ingredient-title">{product.title}</h2>
          <p>{product.description}</p>
          {notes[product.slug] && <p>{notes[product.slug]}</p>}
          <Picker product={product} onSelect={onSelect} />
          {product.campaign && (
            <a href={"/campanas/" + product.slug + "/index.html"}>
              Ver campaña de producto <ArrowUpRight size={15} />
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
function ProductCard({ initial }: { initial: StoreProduct }) {
  const [product, setProduct] = useState(initial);
  const [open, setOpen] = useState(false);
  return (
    <article className="ingredient-card">
      <button
        className="ingredient-info"
        onClick={() => setOpen(true)}
        aria-label={"Ver ficha de " + product.title}
      >
        <Photo
          product={product}
          sizes="(max-width:620px) 90vw, (max-width:980px) 45vw, 320px"
        />
        <div className="ingredient-label">
          <span>{product.category}</span>
          <ArrowUpRight size={19} />
        </div>
        <h3>{product.title}</h3>
      </button>
      <Picker product={product} onSelect={setProduct} />
      {open && (
        <ProductDetail
          product={product}
          onSelect={setProduct}
          onClose={() => setOpen(false)}
        />
      )}
    </article>
  );
}
function ProductGrid() {
  const [category, setCategory] = useState("Todos");
  const { options, catalogReady, error } = useWorkspace();
  const catalogProducts = [
    ...new Set(options.filter((p) => !p.archived).map((p) => p.slug)),
  ].map((slug) => productFor(slug, options));
  if (!catalogProducts.length)
    return (
      <p role="status">
        {error ||
          (catalogReady
            ? "Todavía no hay productos disponibles."
            : "Cargando productos…")}
      </p>
    );
  const cats = ["Todos", ...new Set(catalogProducts.map((p) => p.category))];
  return (
    <div>
      <div className="ingredient-filters" aria-label="Categorías">
        {cats.map((c) => (
          <button
            key={c}
            aria-pressed={c === category}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="ingredient-grid">
        {catalogProducts
          .filter((p) => category === "Todos" || p.category === category)
          .map((product) => (
            <ProductCard key={product.slug} initial={product} />
          ))}
      </div>
    </div>
  );
}
export function Catalog() {
  const { draft } = useWorkspace();
  return (
    <section className="store-section">
      <div className="store-heading">
        <div>
          <p className="store-eyebrow">Catálogo de suscripción</p>
          <h1>
            Los <em>productos.</em>
          </h1>
          <p>
            Abre una ficha para conocer el producto. Elige tus favoritos para
            armar un paquete.
          </p>
        </div>
        <Link
          className="store-primary-button"
          href="/suscripciones/paquetes/crear"
        >
          Mi paquete{draft.contents.length ? " · " + draft.contents.length : ""}{" "}
          <ArrowRight size={17} />
        </Link>
      </div>
      <ProductGrid />
    </section>
  );
}

export function PackageCollection({ home = false }: { home?: boolean }) {
  const {
    catalog,
    catalogReady,
    options,
    error,
    addPack,
    personalReady,
    ready,
    setDraft,
    draft,
  } = useWorkspace();
  const Heading = home ? "h2" : "h1";
  return (
    <section className="store-section">
      <div className="store-heading">
        <div>
          <p className="store-eyebrow">Selección de la casa</p>
          <Heading>
            Paquetes <em>disponibles.</em>
          </Heading>
          <p>
            Combinaciones de nuestros productos. Elige una para recibirla en
            cada entrega o personalízala.
          </p>
        </div>
        <Link
          className="store-primary-button"
          href="/suscripciones/paquetes/crear"
        >
          <Plus size={17} /> Crear mi paquete
        </Link>
      </div>
      {!catalogReady && !error && <p role="status">Cargando paquetes…</p>}
      {catalogReady && !catalog.length && (
        <p>
          Todavía no hay paquetes de la casa. Puedes crear el tuyo con los
          productos del catálogo.
        </p>
      )}
      <div className="package-grid">
        {catalog.map((pack) => (
          <article key={pack.id} className="package-card">
            <div className="package-cover">
              {pack.contents.slice(0, 3).map((line) => (
                <Photo
                  key={line.id}
                  product={productFor(line.id, options)}
                  sizes="(max-width:650px) 45vw, 16vw"
                />
              ))}
            </div>
            <div className="package-copy">
              <h3>{pack.name}</h3>
              <ul>
                {pack.contents.map((line) => (
                  <li key={line.id}>
                    {line.quantity} × {productFor(line.id, options).name}
                  </li>
                ))}
              </ul>
              <strong>
                {money(priceOf(pack.contents, options))}{" "}
                <small>por paquete</small>
              </strong>
              <button
                className="store-primary-button"
                disabled={!ready || !personalReady}
                onClick={() => addPack(pack)}
              >
                Añadir paquete <Plus size={16} />
              </button>
              <Link
                href="/suscripciones/paquetes/crear"
                onClick={(e) => {
                  if (
                    draft.contents.length &&
                    !window.confirm(
                      "¿Reemplazar tu selección en preparación por este paquete?",
                    )
                  ) {
                    e.preventDefault();
                    return;
                  }
                  setDraft({ name: pack.name, contents: pack.contents });
                }}
              >
                Personalizar esta combinación
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
export function Composer() {
  const {
    draft,
    setDraft,
    options,
    user,
    ready,
    personalReady,
    savePack,
    addPack,
  } = useWorkspace();
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [saved, setSaved] = useState<StorePackage | null>(null);
  const guard = useRef(false);
  async function submit() {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    setStatus("");
    try {
      setSaved(await savePack());
    } catch (e) {
      setStatus(message(e));
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="store-section">
      <div className="store-heading">
        <div>
          <p className="store-eyebrow">Paquete personalizado</p>
          <h1>
            Arma <em>tu paquete.</em>
          </h1>
          <p>
            Combina productos, ajusta las cantidades y guarda tu selección en tu
            perfil.
          </p>
        </div>
      </div>
      <div className="composer">
        <div>
          <a className="recipe-jump" href="#mi-seleccion">
            Revisar mi selección ·{" "}
            {draft.contents.reduce((sum, line) => sum + line.quantity, 0)}{" "}
            <ArrowDown size={16} />
          </a>
          <ProductGrid />
        </div>
        <aside id="mi-seleccion" className="recipe" tabIndex={-1}>
          <PackageOpen size={28} />
          <h2>Tu selección</h2>
          {draft.contents.length > 0 ? (
            <>
              <ul>
                {draft.contents.map((l) => (
                  <li key={l.id}>
                    <span>
                      {l.quantity} × {productFor(l.id, options).name}
                    </span>
                    <button
                      aria-label={"Quitar " + productFor(l.id, options).name}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          contents: adjust(draft.contents, l.id, 0),
                        })
                      }
                    >
                      <X size={15} />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="recipe-total">
                Por paquete{" "}
                <strong>{money(priceOf(draft.contents, options))}</strong>
              </p>
              <label>
                Nombre de tu paquete
                <input
                  maxLength={80}
                  value={draft.name}
                  placeholder="Mi selección"
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              {ready &&
                (user ? (
                  <button
                    className="store-primary-button"
                    disabled={busy || !personalReady || !draft.name.trim()}
                    onClick={() => void submit()}
                  >
                    {busy ? "Guardando…" : "Guardar paquete privado"}
                  </button>
                ) : (
                  <Link
                    className="store-primary-button"
                    href="/suscripciones/acceso?volver=crear"
                  >
                    Iniciar sesión para guardar
                  </Link>
                ))}
            </>
          ) : saved ? (
            <>
              <p role="status">
                <Check size={15} /> Guardaste «{saved.name}» en tu perfil.
              </p>
              <button
                className="store-primary-button"
                onClick={() => addPack(saved)}
              >
                Añadir paquete al carrito
              </button>
              <Link href="/suscripciones/perfil">Ver mis paquetes</Link>
            </>
          ) : (
            <p>Elige el primer producto para empezar.</p>
          )}
          {status && <p role="alert">{status}</p>}
        </aside>
      </div>
    </section>
  );
}
