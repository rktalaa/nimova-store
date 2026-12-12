import { NextResponse, type NextRequest } from "next/server";

/**
 * With ADMIN_HOST set (e.g. store.talaabrands.team), the admin lives only on that address:
 * there every non-admin page goes to /admin, and on the shop's own address /admin is not found.
 * Without it, the admin stays at /admin on every address.
 */
export function middleware(req: NextRequest) {
  const adminHost = process.env.ADMIN_HOST?.toLowerCase();
  if (!adminHost) return NextResponse.next();
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const path = req.nextUrl.pathname;
  const isAdminPath = path === "/admin" || path.startsWith("/admin/");
  if (host === adminHost) {
    if (isAdminPath) return NextResponse.next();
    return NextResponse.redirect(new URL("/admin", `${req.nextUrl.protocol}//${req.headers.get("host")}`));
  }
  if (isAdminPath) return new NextResponse("Not found", { status: 404 });
  return NextResponse.next();
}

export const config = {
  // pages only: Next's own files, images and the API pass through untouched
  matcher: ["/((?!_next/|api/|img/|favicon|robots|sitemap|.*\\.[a-z0-9]+$).*)"],
};
