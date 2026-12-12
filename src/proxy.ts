import { NextRequest, NextResponse } from "next/server";

const canonicalOrigin = "https://www.productostajiri.com";
const legacyHosts = new Set([
  "productostajiri.com",
  "productos.tajiri.com",
]);

export function proxy(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0].toLowerCase();

  if (host && legacyHosts.has(host)) {
    const destination = new URL(request.nextUrl.pathname + request.nextUrl.search, canonicalOrigin);
    return NextResponse.redirect(destination, 308);
  }

  return NextResponse.next();
}
