import { NextResponse, type NextRequest } from "next/server";

/**
 * With ADMIN_HOST set (e.g. store.talaabrands.team), the admin lives only on that address:
 * there every non-admin page goes to /admin, and on the shop's own address /admin is not found.
 * Without it, the admin stays at /admin on every address.
 *
 * Shop pages are built once per country and kept in Vercel's cache (see app/s/[cc]). Shoppers keep
 * the same addresses: each page is quietly served from /s/{country}{path}, the country taken from
 * the country cookie. Any change in the admin clears that cache (lib/refresh-store.ts).
 */
const COUNTRY_COOKIE = "nimova_country";
const DEFAULT_COUNTRY = "AE";
const PASS = /^\/(admin|api|media|img|_next|_vercel|\.well-known)(\/|$)|^\/(favicon|robots|sitemap)/;

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isAdminPath = path === "/admin" || path.startsWith("/admin/");
  const adminHost = process.env.ADMIN_HOST?.toLowerCase();
  if (adminHost) {
    const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
    if (host === adminHost) {
      if (isAdminPath) return NextResponse.next();
      return NextResponse.redirect(new URL("/admin", `${req.nextUrl.protocol}//${req.headers.get("host")}`));
    }
    if (isAdminPath) return new NextResponse("Not found", { status: 404 });
  }
  if (PASS.test(path)) return NextResponse.next();

  const raw = (req.cookies.get(COUNTRY_COOKIE)?.value ?? "").toUpperCase();
  const cc = /^[A-Z]{2}$/.test(raw) ? raw : DEFAULT_COUNTRY;
  const url = req.nextUrl.clone();
  const sp = url.searchParams;
  let target = path === "/" ? "" : path.replace(/\/+$/, "");

  // Shop filters live in the path so each one can be cached.
  const age = sp.get("age");
  if (target === "/collections/all" && age) {
    target += "/" + encodeURIComponent(age);
    sp.delete("age");
  }
  // Sorted or filtered reviews are shown by a page that is never cached.
  const product = target.match(/^\/products\/[^/]+$/);
  if (product && (sp.has("sort") || sp.has("stars") || sp.has("photos"))) target += "/reviews";
  else if (/^\/products\/[^/]+\/reviews$/.test(target)) target += "-"; // only reachable through the rewrite above

  url.pathname = `/s/${cc}${target}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // pages only: Next's own files, images and the API pass through untouched
  matcher: ["/((?!_next/|api/|img/|media/|favicon|robots|sitemap|.*\\.[a-z0-9]+$).*)"],
};
