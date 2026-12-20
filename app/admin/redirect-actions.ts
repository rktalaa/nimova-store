"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { logActivity } from "@/lib/activity";
import { normalPath, okFrom, okTo } from "@/lib/redirects";

export async function addRedirectAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("cms");
  const rawFrom = String(form.get("from") ?? "").trim().replace(/^https?:\/\/[^/]+/i, ""); // a full store address is fine too
  const rawTo = String(form.get("to") ?? "").trim().replace(/^https?:\/\/(www\.)?nimovababy\.com(?=\/)/i, "");
  const note = String(form.get("note") ?? "").trim().slice(0, 200);
  if (!rawFrom || !rawTo) return "Fill in both addresses.";
  const from = normalPath(rawFrom);
  if (!okFrom(from)) return "The old address must be a path on this store, like /pages/old-name (letters, numbers and dashes).";
  if (from === "/") return "The home page can't be redirected.";
  const to = rawTo.startsWith("/") ? rawTo.replace(/\/+$/, "") || "/" : rawTo;
  if (!okTo(to)) return "The new address must start with / (a page on this store) or https://.";
  if (normalPath(to) === from) return "The new address is the same as the old one.";
  const [loop] = await db().select().from(t.redirects).where(eq(t.redirects.fromPath, normalPath(to)));
  if (loop && to.startsWith("/")) return `${to} is itself redirected to ${loop.toPath}. Point straight to ${loop.toPath} instead.`;
  const [had] = await db().select().from(t.redirects).where(eq(t.redirects.fromPath, from));
  await db().insert(t.redirects).values({ fromPath: from, toPath: to, note: note || null, createdBy: me.email || me.name })
    .onConflictDoUpdate({ target: t.redirects.fromPath, set: { toPath: to, note: note || null, createdBy: me.email || me.name, createdAt: new Date() } });
  await logActivity(me, { area: "pages", action: had ? "edited" : "added", entity: `Redirect ${from}`, summary: `${had ? "Changed" : "Added"} redirect ${from} → ${to}`,
    before: had ? { to: had.toPath } : undefined, after: { to } });
  revalidatePath("/", "layout");
  return "saved";
}

export async function deleteRedirectAction(form: FormData) {
  const me = await requireAdmin("cms");
  const from = String(form.get("from") ?? "");
  const [had] = await db().select().from(t.redirects).where(eq(t.redirects.fromPath, from));
  if (had) {
    await db().delete(t.redirects).where(eq(t.redirects.fromPath, from));
    await logActivity(me, { area: "pages", action: "deleted", entity: `Redirect ${from}`, summary: `Deleted redirect ${from} → ${had.toPath}`, before: { to: had.toPath } });
    revalidatePath("/", "layout");
  }
}
