import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {source: '/:path*', headers: [
        {key: 'X-Content-Type-Options', value: 'nosniff'},
        {key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'"},
        {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
        {key: 'X-Frame-Options', value: 'SAMEORIGIN'},
        {key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()'},
      ]},
      {source: '/:path*', has: [{type: 'host', value: '(www\\.)?productostajiri\\.com'}], headers: [{key: 'Strict-Transport-Security', value: 'max-age=31536000'}]},
      {source: '/images/responsive/:path*', headers: [{key: 'Cache-Control', value: 'public, max-age=31536000, immutable'}]},
      {source: '/admin/:path*', headers: [
        {key: 'X-Robots-Tag', value: 'noindex, nofollow'},
        {key: 'Cache-Control', value: 'private, no-store'},
      ]},
      {source: '/campanas/chakula/:path*', headers: [{key: 'X-Robots-Tag', value: 'noindex, follow'}]},
      {source: '/api/:path*', headers: [{key: 'X-Robots-Tag', value: 'noindex, nofollow'}]},
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
