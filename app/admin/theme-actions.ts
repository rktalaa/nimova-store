"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { logActivity } from "@/lib/activity";
import { refreshStore } from "@/lib/refresh-store";
import { DEFAULT_THEME, NAV, getAnalytics, getTheme, normaliseTheme, okGa4, okPixel, type Theme } from "@/lib/theme";

async function put(key: string, value: unknown, by: string) {
  await db().insert(t.storeSettings).values({ key, value, updatedBy: by, updatedAt: new Date() })
    .onConflictDoUpdate({ target: t.storeSettings.key, set: { value, updatedBy: by, updatedAt: new Date() } });
}

/** What the log shows for a theme: only what differs from the built-in look. */
function forLog(th: Theme) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(th.colours)) if (v) out[`colour: ${k}`] = v;
  for (const k of ["headFont", "bodyFont", "logoUrl", "faviconUrl", "announcement", "announcementHref"] as const) if (th[k] !== DEFAULT_THEME[k]) out[k] = th[k];
  if (th.nav) out.menu = th.nav.map((l) => `${l.label} (${l.href})`).join(", ");
  if (th.footer) out.footer = th.footer.map((c) => `${c.title}: ${c.links.map((l) => l.label).join(", ")}`).join(" | ");
  return out;
}

export async function saveThemeAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("cms");
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("theme") ?? "{}")); } catch { return "The form didn't send properly. Reload and try again."; }
  const r = (raw ?? {}) as Record<string, unknown>;
  // Spot what normalising would quietly drop, so nothing typed is lost without a word.
  const badLink = [...(Array.isArray(r.nav) ? r.nav : []), ...(Array.isArray(r.footer) ? r.footer.flatMap((c) => (Array.isArray(c?.links) ? c.links : [])) : [])]
    .find((l) => l && typeof l === "object" && String(l.label ?? "").trim() && !/^(\/(?!\/)|https:\/\/|mailto:)/.test(String(l.href ?? "").trim()));
  if (badLink) return `The link for “${String(badLink.label).trim()}” must start with / (a page on this store), https:// or mailto:.`;
  const cols = (r.colours && typeof r.colours === "object" ? r.colours : {}) as Record<string, unknown>;
  const badColour = Object.entries(cols).find(([, v]) => typeof v === "string" && v.trim() && !/^#[0-9a-f]{6}$/i.test(v.trim()));
  if (badColour) return `“${String(badColour[1])}” isn't a colour code. Use 6 digits after #, like #2f5d2a, or pick from the colour box.`;
  const th = normaliseTheme(raw);
  // A menu the same as the built-in one is stored as "built-in", so later changes to the default reach it.
  if (th.nav && JSON.stringify(th.nav) === JSON.stringify(NAV)) th.nav = null;
  if (th.nav && !th.nav.length) return "The menu needs at least one link.";
  const before = await getTheme();
  await put("theme", th, me.email || me.name);
  await logActivity(me, { area: "theme", action: "edited", entity: "Theme", summary: "Edited the store's theme (colours, fonts, logo, menu or footer)", before: forLog(before), after: forLog(th) });
  refreshStore();
  redirect("/admin/theme?saved=1");
}

export async function resetThemeAction() {
  const me = await requireAdmin("cms");
  const before = await getTheme();
  await db().delete(t.storeSettings).where(eq(t.storeSettings.key, "theme"));
  await logActivity(me, { area: "theme", action: "reset", entity: "Theme", summary: "Put the store's theme back to the built-in look", before: forLog(before), after: {} });
  refreshStore();
  redirect("/admin/theme?saved=1");
}

export async function saveAnalyticsAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("cms");
  const ga4 = String(form.get("ga4") ?? "").trim().toUpperCase();
  const metaPixel = String(form.get("metaPixel") ?? "").trim();
  if (ga4 && !okGa4(ga4)) return "The Google Analytics measurement ID looks like G-XXXXXXXXXX.";
  if (metaPixel && !okPixel(metaPixel)) return "The Meta pixel ID is a number, usually 15 or 16 digits.";
  const before = await getAnalytics();
  await put("analytics", { ga4, metaPixel }, me.email || me.name);
  await logActivity(me, { area: "theme", action: "edited", entity: "Analytics", summary: "Changed the analytics IDs (Google Analytics, Meta pixel)", before, after: { ga4, metaPixel } });
  refreshStore();
  return "saved";
}
