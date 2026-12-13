"use server";
import { saveRoutes } from "@/lib/routes";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { addBlock, countryCopy, deleteBlock, getBlock, moveBlock, saveBlock } from "@/lib/admin-content";
import { okImageUrl } from "@/lib/upload";
import { toMinor } from "@/lib/money";

const str = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const okHref = (h: string) => h === "" || /^\/[^/]/.test(h) || /^https:\/\//.test(h);

/** Keeps only the fields each block type uses, and checks links. */
function clean(type: string, d: Record<string, unknown>): Record<string, unknown> | string {
  const image = str(d.image, 1000), mobileImage = str(d.mobileImage, 1000), ctaHref = str(d.ctaHref, 500);
  if (image && !okImageUrl(image)) return "Image links must start with https:// or /.";
  if (mobileImage && !okImageUrl(mobileImage)) return "The phone picture link must start with https:// or /.";
  const image2 = str(d.image2, 1000);
  if (image2 && !okImageUrl(image2)) return "The second picture link must start with https:// or /.";
  if (!okHref(ctaHref)) return "Button links must start with / (a page on this store) or https://.";
  switch (type) {
    case "hero": return { image, mobileImage, title: str(d.title), text: str(d.text, 600), ctaLabel: str(d.ctaLabel, 40), ctaHref,
      style: str(d.style) === "offer" ? "offer" : "", eyebrow: str(d.eyebrow, 60), highlight: str(d.highlight, 40), highlightSub: str(d.highlightSub, 60),
      code: str(d.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, ""), image2: str(d.style) === "offer" ? image2 : "" };
    case "banner": return { image, mobileImage, title: str(d.title), text: str(d.text, 600), ctaLabel: str(d.ctaLabel, 40), ctaHref,
      tone: ["soft", "peach", ""].includes(str(d.tone)) ? str(d.tone) : "", flip: d.flip === true };
    case "products": return { title: str(d.title), handles: Array.isArray(d.handles) ? d.handles.map((h) => str(h, 120)).filter(Boolean).slice(0, 12) : [] };
    case "values": return { items: (Array.isArray(d.items) ? d.items : []).slice(0, 6).map((x) => (Array.isArray(x) ? [str(x[0], 80), str(x[1], 300)] : ["", ""])).filter(([h]) => h) };
    case "journal": return { title: str(d.title), blog: str(d.blog, 60).replace(/[^a-z0-9-]/g, "") || "news" };
    case "soon": {
      const items = (Array.isArray(d.items) ? d.items : []).map((x) => {
        const o = (typeof x === "string" ? { title: x } : x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return { title: str(o.title, 120), image: str(o.image, 1000), href: str(o.href, 500) };
      }).filter((x) => x.title).slice(0, 12);
      const bad = items.find((x) => x.image && !okImageUrl(x.image));
      if (bad) return `The picture for ${bad.title} must be a link starting with https:// or /.`;
      const badHref = items.find((x) => !okHref(x.href));
      if (badHref) return `The link for ${badHref.title} must start with / (a page on this store) or https://.`;
      return { title: str(d.title), items };
    }
    default: return "Unknown block type.";
  }
}

export async function saveBlockAction(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin("cms");
  const id = Number(form.get("id"));
  const b = await getBlock(id);
  if (!b) return "This block was deleted.";
  let data: Record<string, unknown>;
  try { data = JSON.parse(String(form.get("data") ?? "{}")); } catch { return "The form didn't send properly. Reload and try again."; }
  const cleaned = clean(b.type, data);
  if (typeof cleaned === "string") return cleaned;
  const country = str(form.get("country"), 2).toUpperCase() || null;
  await saveBlock(id, cleaned, country, form.get("enabled") === "on");
  revalidatePath("/", "layout");
  redirect(`/admin/content/${id}?saved=1`);
}

export async function blockListAction(form: FormData) {
  await requireAdmin("cms");
  const id = Number(form.get("id"));
  const op = String(form.get("op"));
  if (op === "up" || op === "down") await moveBlock(id, op === "up" ? -1 : 1);
  else if (op === "delete") await deleteBlock(id);
  else if (op === "toggle") { const b = await getBlock(id); if (b) await saveBlock(id, b.data, b.country, !b.enabled); }
  else if (op === "add") { const b = await addBlock(String(form.get("type"))); redirect(`/admin/content/${b.id}`); }
  else if (op === "copy") { const c = await countryCopy(id, String(form.get("country")).toUpperCase().slice(0, 2)); if (c) redirect(`/admin/content/${c.id}`); }
  revalidatePath("/", "layout");
}

const countrySchema = z.object({
  code: z.string().regex(/^[A-Z]{2}$/), name: z.string().min(1).max(80), currency: z.string().regex(/^[A-Z]{3}$/),
  enabled: z.boolean(),
  shippingFee: z.number().min(0), freeShippingOver: z.number().min(0).nullable(), codEnabled: z.boolean(), codUntilCards: z.boolean(), codFee: z.number().min(0), sortOrder: z.number().int(),
});

const FIELD: Record<string, string> = {
  code: "country code", name: "name", currency: "currency", shippingFee: "delivery fee", freeShippingOver: "free delivery amount", codFee: "cash on delivery fee", sortOrder: "order in the list",
};

export async function saveCountryAction(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin("serviceability");
  const f = (k: string) => String(form.get(k) ?? "").trim();
  const num = (k: string) => (f(k) === "" ? null : Number(f(k)));
  const parsed = countrySchema.safeParse({
    code: f("code").toUpperCase(), name: f("name"), currency: f("currency").toUpperCase(), enabled: form.get("enabled") === "on",
    shippingFee: num("shippingFee") ?? 0, freeShippingOver: num("freeShippingOver"), codEnabled: form.get("codEnabled") === "on", codUntilCards: form.get("codUntilCards") === "on",
    codFee: num("codFee") ?? 0, sortOrder: num("sortOrder") ?? 0,
  });
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => FIELD[String(i.path[0])] ?? String(i.path[0])))];
    return `Check ${f("code") || "the country"}: ${fields.join(", ")}. Codes are 2 letters (country) and 3 letters (currency), days are whole numbers up to 90, and fees can't be negative.`;
  }
  const c = parsed.data;
  // Warehouses for this country, in the order they're tried. Rows with no warehouse picked are skipped.
  const whs = form.getAll("r_wh").map((v) => String(v).trim().toUpperCase().slice(0, 40));
  const mins = form.getAll("r_min").map((v) => String(v).trim()), maxs = form.getAll("r_max").map((v) => String(v).trim());
  const routes: { warehouseCode: string; tatMinDays: number; tatMaxDays: number }[] = [];
  for (let i = 0; i < whs.length; i++) {
    if (!whs[i]) continue;
    const lo = Number(mins[i] || 0), hi = Number(maxs[i] || 0);
    if (![lo, hi].every((n) => Number.isInteger(n) && n >= 0 && n <= 90)) return `${c.code}, ${whs[i]}: delivery days are whole numbers from 0 to 90.`;
    if (hi < lo) return `${c.code}, ${whs[i]}: the latest delivery day can't be before the earliest.`;
    if (routes.some((r) => r.warehouseCode === whs[i])) return `${c.code}: ${whs[i]} is listed twice.`;
    routes.push({ warehouseCode: whs[i], tatMinDays: lo, tatMaxDays: hi });
  }
  if (c.enabled && !routes.length) return `${c.code}: pick at least one warehouse to ship from, or turn off selling here.`;
  const row = {
    name: c.name, currency: c.currency, enabled: c.enabled,
    shippingFee: toMinor(c.shippingFee, c.currency), freeShippingOver: c.freeShippingOver == null ? null : toMinor(c.freeShippingOver, c.currency),
    codEnabled: c.codEnabled, codUntilCards: c.codUntilCards, codFee: toMinor(c.codFee, c.currency), sortOrder: c.sortOrder,
  };
  const [had] = await db().select({ code: t.countries.code }).from(t.countries).where(eq(t.countries.code, c.code));
  if (had) await db().update(t.countries).set(row).where(eq(t.countries.code, c.code));
  else await db().insert(t.countries).values({ code: c.code, ...row });
  await saveRoutes(c.code, routes);
  revalidatePath("/", "layout");
  return "saved";
}
