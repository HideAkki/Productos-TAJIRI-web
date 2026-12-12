"use client";
import { subscriptionIdentity } from "@/lib/store/identity";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ShoppingBag, UserRound, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { StoreWorkspace, useWorkspace } from "./Workspace";
import { TajiriHeader } from "../layout/SiteHeader";
import SignOutButton from "./SignOutButton";
import StoreCart from "./StoreCart";

function Shell({ children }: { children: ReactNode }) {
  const {
    user,
    ready,
    items,
    cartOpen,
    openCart,
    closeCart,
    error,
    retryCatalog,
  } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null),
    path = usePathname();
  useEffect(() => {
    if (
      ready &&
      new URLSearchParams(window.location.search).get("carrito") === "1"
    ) {
      openCart();
      const url = new URL(window.location.href);
      url.searchParams.delete("carrito");
      history.replaceState(history.state, "", url);
    }
  }, [path, openCart, ready]);
  useEffect(() => {
    if (cartOpen && !dialog.current?.open) dialog.current?.showModal();
    else if (!cartOpen && dialog.current?.open) dialog.current.close();
    if (cartOpen) {
      const before = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = before;
      };
    }
  }, [cartOpen]);
  const accountPath = user ? "/suscripciones/perfil" : "/suscripciones/acceso";
  const accountLabel = user ? "Mi Club" : "Iniciar sesión";
  const quantity = items.reduce((total, item) => total + item.quantity, 0);
  const sections = [
    [subscriptionIdentity, "/suscripciones"],
    ["Productos", "/suscripciones/catalogo"],
    ["Paquetes", "/suscripciones/paquetes"],
  ];
  return (
    <div className="store-app">
      <TajiriHeader
        className="store-header"
        label={subscriptionIdentity}
        links={sections.map(([label, href]) => {
          const current =
            path === href
              ? "page"
              : href !== "/suscripciones" && path.startsWith(href + "/")
                ? "location"
                : undefined;
          return (
            <Link key={href} href={href} aria-current={current}>
              {label}
            </Link>
          );
        })}
        mobileLinks={
          ready && (
            <>
              <Link
                href={accountPath}
                aria-current={path === accountPath ? "page" : undefined}
              >
                {accountLabel}
              </Link>
              <SignOutButton />
            </>
          )
        }
        actions={
          <div className="store-tools">
            {ready && (
              <Link
                className="store-account-link"
                href={accountPath}
                aria-current={path === accountPath ? "page" : undefined}
              >
                <UserRound size={16} aria-hidden="true" />
                {accountLabel}
              </Link>
            )}
            <SignOutButton />
            <button
              className="store-cart-trigger"
              type="button"
              onClick={openCart}
              aria-haspopup="dialog"
              aria-label={`Abrir carrito con ${quantity} ${quantity === 1 ? "paquete" : "paquetes"}`}
            >
              <ShoppingBag size={17} aria-hidden="true" />
              <span className="store-cart-label">Carrito</span>
              <span>{quantity}</span>
            </button>
          </div>
        }
      />
      <main>
        <p className="store-demo-notice">
          <strong>Demo de suscripciones</strong>
          <span>Puedes armar paquetes y probar el pago sin cargos reales.</span>
        </p>
        {error && (
          <p role="alert">
            {error}{" "}
            {retryCatalog && (
              <button className="store-text-button" onClick={retryCatalog}>
                Reintentar
              </button>
            )}
          </p>
        )}
        {children}
      </main>
      <dialog
        ref={dialog}
        className="store-drawer"
        aria-labelledby="cart-title"
        onClose={closeCart}
        onClick={(e) => {
          if (
            e.target === dialog.current ||
            (e.target as Element).closest("a[href]:not([target])")
          )
            closeCart();
        }}
      >
        <div className="drawer-inner">
          <button
            className="store-icon drawer-close"
            aria-label="Cerrar carrito"
            onClick={closeCart}
          >
            <X />
          </button>
          {cartOpen && <StoreCart />}
        </div>
      </dialog>
      <div data-tj-consent-slot="" />
      <footer className="store-footer">
        <Link href="/">Volver al sitio principal</Link>
        <a href="/privacidad">Privacidad</a>
        <button data-tj-consent="">Configurar cookies</button>
        <span>Suscripciones de prueba · Precios en COP</span>
      </footer>
    </div>
  );
}
export default function StoreShell({ children }: { children: ReactNode }) {
  return (
    <StoreWorkspace>
      <Shell>{children}</Shell>
    </StoreWorkspace>
  );
}
