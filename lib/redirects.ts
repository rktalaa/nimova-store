import { notFound, permanentRedirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";

/** An address as the redirects table keeps it: lower case, no query, no trailing slash. */
export function normalPath(p: string) {
  let s = p.trim().split(/[?#]/)[0];
  try { s = decodeURI(s); } catch { /* keep as typed */ }
  s = s.toLowerCase().replace(/\/+$/, "");
  return s.startsWith("/") ? s : `/${s}`;
}
export const okFrom = (p: string) => /^\/[a-z0-9\-._~%/]+$/.test(p) && !/^\/(admin|api|_next|media|img)(\/|$)/.test(p) && !p.includes("//");
export const okTo = (p: string) => /^\/(?!\/)[^\s"'<>]*$/.test(p) || /^https:\/\/[^\s"'<>]+$/.test(p);

export async function listRedirects() {
  return db().select().from(t.redirects).orderBy(asc(t.redirects.fromPath));
}

/**
 * For a shop address that has no page: sends the shopper on (301) when the admin's redirect list has the
 * address, otherwise shows "not found". Shop pages are cached, so a page built this way stays a redirect
 * until the next change in the admin clears the cache.
 */
export async function missing(path: string): Promise<never> {
  let to: string | undefined;
  try {
    const [row] = await db().select({ to: t.redirects.toPath }).from(t.redirects).where(eq(t.redirects.fromPath, normalPath(path)));
    to = row?.to;
  } catch (e) {
    console.error("redirect lookup failed", e);
  }
  if (to && normalPath(to) !== normalPath(path)) permanentRedirect(to);
  notFound();
}
