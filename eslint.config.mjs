import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Public pages use cross-document View Transitions. The admin boundary also
    // needs a fresh document so recording SDKs cannot persist between pages.
    files: [
      "src/app/{galeria/page,not-found}.tsx",
      "src/components/{analytics/Dashboard,blog/Blog,gallery/Gallery,history/HistoryPage,layout/SiteFooter,layout/SiteHeader,portfolio/Portfolio,products/ProductDirectory}.tsx",
    ],
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
  {
    // These components ship generated WebP/srcSet assets or thumbnails from
    // the gallery and Instagram providers. Preserve their existing image URLs.
    files: [
      "src/app/not-found.tsx",
      "src/components/home/{Catalog,Featured,Hero,Story}.tsx",
      "src/components/{blog/Blog,blog/BlogImage,gallery/Gallery,history/HistoryPage,layout/SiteFooter,layout/SiteHeader,portfolio/Portfolio,products/ProductDirectory}.tsx",
    ],
    rules: { "@next/next/no-img-element": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
