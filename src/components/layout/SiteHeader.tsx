"use client";

import "./page-transitions.css";
import "../../../public/page-reader.css";
import { mountPageReader } from "../../../public/page-reader";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

function closeMenu(event: MouseEvent<HTMLElement>) {
  if ((event.target as HTMLElement).closest("a, button")) {
    event.currentTarget.closest("details")?.removeAttribute("open");
  }
}

type HeaderProps = {
  links: ReactNode;
  mobileLinks?: ReactNode;
  actions: ReactNode;
  className?: string;
  label?: string;
};

export function TajiriHeader({
  links,
  mobileLinks,
  actions,
  className = "",
  label = "Navegación principal",
}: HeaderProps) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (readerRef.current) return mountPageReader(readerRef.current);
  }, [pathname]);
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const dismiss = (event: PointerEvent) => {
      if (
        menu.open &&
        event.target instanceof Node &&
        !menu.contains(event.target)
      )
        menu.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    const resize = () => {
      if (window.innerWidth > 900) menu.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return (
    <>
      <header className={`site-header ${className}`.trim()} id="inicio">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="Productos Tajiri, inicio">
            <img
              src="/images/brand/logo-tajiri.webp"
              srcSet="/images/responsive/4e2f4d2c3c454ce1122e-160.webp 160w, /images/brand/logo-tajiri.webp 256w"
              sizes="64px"
              alt=""
              width="57"
              height="57"
              decoding="async"
            />
            <span>
              PRODUCTOS
              <br />
              <b>TAJIRI®</b>
            </span>
          </a>
          <nav className="desktop-nav" aria-label={label}>
            {links}
          </nav>
          {actions}
          <details className="mobile-menu" ref={menuRef}>
            <summary aria-label="Menú de navegación">
              Menú <span aria-hidden="true">☰</span>
            </summary>
            <nav aria-label={`${label} móvil`} onClick={closeMenu}>
              {links}
              {mobileLinks}
            </nav>
          </details>
        </div>
      </header>
      <div className="page-reader" ref={readerRef} />
    </>
  );
}

export default function SiteHeader({
  productsPage = false,
  historyPage = false,
  galleryPage = false,
  portfolioPage = false,
  blogPage = false,
}: {
  productsPage?: boolean;
  historyPage?: boolean;
  galleryPage?: boolean;
  portfolioPage?: boolean;
  blogPage?: boolean;
}) {
  const links = (
    <>
      <a href="/productos" aria-current={productsPage ? "page" : undefined}>
        Productos
      </a>
      <a
        href="/nuestra-historia"
        aria-current={historyPage ? "page" : undefined}
      >
        Nuestra historia
      </a>
      <a href="/galeria" aria-current={galleryPage ? "page" : undefined}>
        Galería
      </a>
      <a href="/portafolio" aria-current={portfolioPage ? "page" : undefined}>
        Portafolio
      </a>
      <a href="/blog" aria-current={blogPage ? "page" : undefined}>
        Blog
      </a>
      <a href="/#innovacion">Innovación</a>
    </>
  );
  return (
    <TajiriHeader
      links={links}
      mobileLinks={<a href="#contacto">Contacto</a>}
      actions={
        <a className="contact-link" href="#contacto">
          Hablemos <span aria-hidden="true">↗</span>
        </a>
      }
    />
  );
}
