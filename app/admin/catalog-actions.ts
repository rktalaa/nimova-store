"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { can, currentAdmin, requireAdmin } from "@/lib/admin-auth";
import { CatalogError, importProducts, saveProduct, type ImportResult } from "@/lib/admin-catalog";
import { toMinor } from "@/lib/money";
import { UploadError, uploadImage } from "@/lib/upload";
import { logActivity, productSnapshot } from "@/lib/activity";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getSetting, setSetting } from "@/lib/settings";
import { notifyBackInStock, waitingStock, waitlistCounts } from "@/lib/back-in-stock";

/** The product form sends one JSON payload with prices in normal units (AED 49, not 4900). */
const payloadSchema = z.object({
  id: z.number().int().positive().optional(),
  handle: z.string(), sku: z.string(), title: z.string(), productType: z.string(), ageFrom: z.string(),
  status: z.enum(["active", "draft", "archived"]), sortOrder: z.coerce.number().int().catch(0),
  lead: z.string(), points: z.string(), body: z.string(), weightGrams: z.string(), tags: z.string(),
  images: z.array(z.object({ url: z.string(), alt: z.string() })),
  prices: z.record(z.string(), z.object({ amount: z.string(), compareAt: z.string() })),
  stock: z.record(z.string(), z.string()).optional(),
  videos: z.array(z.string()).max(10).default([]),
  // --- admin stream: stock alert, packed size (cm) and search fields ---
  extra: z.object({ lowStockAt: z.string(), lengthCm: z.string(), widthCm: z.string(), heightCm: z.string(), seoTitle: z.string(), seoDescription: z.string() }).partial().optional(),
  pairsWith: z.array(z.string()).max(8).default([]),
  sizeGuide: z.string().default(""), materials: z.string().default(""), care: z.string().default(""),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).max(20).default([]),
});

/** The admin stream's form fields as saved: sizes in whole millimetres, empty boxes as null. */
function extraFields(x: z.infer<typeof payloadSchema>["extra"]) {
  if (!x) return undefined;
  const mm = (v?: string) => { const c = n(v ?? ""); return c == null ? null : Math.round(c * 10); };
  const whole = (v?: string) => { const c = n(v ?? ""); return c == null ? null : Math.round(c); };
  return {
    lowStockAt: whole(x.lowStockAt), lengthMm: mm(x.lengthCm), widthMm: mm(x.widthCm), heightMm: mm(x.heightCm),
    seoTitle: orNull(x.seoTitle ?? ""), seoDescription: orNull(x.seoDescription ?? ""),
  };
}

const n = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s));
const orNull = (s: string) => s.trim() || null;

export async function saveProductAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("products");
  let id: number;
  try {
    const p = payloadSchema.parse(JSON.parse(String(form.get("payload") ?? "{}")));
    const before = p.id ? await productSnapshot(p.id) : undefined;
    const prices: Record<string, { amount: number; compareAt: number | null }> = {};
    for (const [c, v] of Object.entries(p.prices)) {
      const a = n(v.amount);
      if (a == null) continue;
      if (a < 0) return `The ${c} price can't be negative.`;
      const cmp = n(v.compareAt);
      prices[c] = { amount: toMinor(a, c), compareAt: cmp != null && cmp > a ? toMinor(cmp, c) : null };
    }
    const saved = await saveProduct({
      id: p.id, handle: p.handle.trim(), sku: p.sku.trim(), title: p.title.trim(), productType: orNull(p.productType), ageFrom: orNull(p.ageFrom),
      status: p.status, sortOrder: p.sortOrder, lead: orNull(p.lead), body: orNull(p.body),
      points: p.points.split("\n").map((x) => x.trim()).filter(Boolean),
      tags: p.tags.split(",").map((x) => x.trim()).filter(Boolean),
      weightGrams: n(p.weightGrams) == null ? null : Math.round(n(p.weightGrams)!),
      images: p.images.filter((i) => i.url.trim()).map((i) => ({ url: i.url.trim(), alt: orNull(i.alt) })),
      prices,
      videos: p.videos.map((v) => v.trim()).filter(Boolean),
      extra: extraFields(p.extra),
      pairsWith: [...new Set(p.pairsWith.map((h) => h.trim()).filter((h) => h && h !== p.handle.trim()))],
      sizeGuide: orNull(p.sizeGuide), materials: orNull(p.materials), care: orNull(p.care),
      faq: p.faq.map((x) => ({ q: x.q.trim(), a: x.a.replace(/\r\n/g, "\n").trim() })).filter((x) => x.q || x.a),
    });
    id = saved.id;
    const after = await productSnapshot(id);
    await logActivity(me, { area: "products", action: saved.created ? "added" : "edited", entity: `Product ${after?.handle ?? id}`,
      summary: `${saved.created ? "Added" : "Edited"} product ${after?.title ?? p.title}`, before, after });
  } catch (e) {
    if (e instanceof z.ZodError) return e.issues.map((x) => x.message).join(" ");
    if (e instanceof CatalogError) return e.message;
    if (e instanceof SyntaxError) return "The form didn't send properly. Reload and try again.";
    throw e;
  }
  revalidatePath("/admin/products");
  redirect(`/admin/products/${id}?saved=1`);
}

export async function uploadImageAction(form: FormData): Promise<{ url?: string; error?: string }> {
  // Product pictures, and also logos, favicons and home block pictures for people with CMS access only.
  const who = await currentAdmin();
  const me = who && can(who, "cms") && !can(who, "products") ? who : await requireAdmin("products");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose an image first." };
  try {
    const folder = String(form.get("folder") ?? "images").replace(/[^a-z]/g, "") || "images";
    const url = await uploadImage(file, folder);
    await logActivity(me, { area: "media", action: "uploaded", entity: file.name.slice(0, 200), summary: `Uploaded a picture (${file.name.slice(0, 120)}) to ${folder}`, after: { url, bytes: file.size } });
    return { url };
  } catch (e) {
    if (e instanceof UploadError) return { error: e.message };
    console.error(e);
    return { error: "The upload didn't work. Try again, or paste an image link." };
  }
}

export async function importAction(_: ImportResult | { error: string } | null, form: FormData): Promise<ImportResult | { error: string }> {
  const me = await requireAdmin("products");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file first." };
  if (file.size > 3 * 1024 * 1024) return { error: "The file must be under 3 MB." };
  const cur = String(form.get("currency") ?? "AED").toUpperCase();
  if (!/^[A-Z]{3}$/.test(cur)) return { error: "Pick the currency of the Shopify prices." };
  const waiting = await waitlistCounts().then((m) => waitingStock([...m.keys()])).catch(() => new Map());
  const res = await importProducts(await file.text(), { shopifyCurrency: cur, copyImages: form.get("copyImages") === "on" });
  if (res.created.length || res.updated.length) await notifyBackInStock(waiting);
  if (res.created.length || res.updated.length)
    await logActivity(me, { area: "products", action: "imported", entity: file.name.slice(0, 200),
      summary: `Imported products from ${file.name.slice(0, 120)}: ${res.created.length} added, ${res.updated.length} updated`, after: { created: res.created, updated: res.updated } });
  revalidatePath("/admin/products");
  return res;
}

export type BulkProductResult = { ok: boolean; msg: string } | null;

/** Sets the status and/or prices of several products at once. Empty boxes leave that field as it is. */
export async function bulkProductsAction(_: BulkProductResult, form: FormData): Promise<BulkProductResult> {
  const me = await requireAdmin("products");
  const ids = [...new Set(form.getAll("id").map((v) => Number(v)).filter((v) => Number.isInteger(v) && v > 0))].slice(0, 500);
  if (!ids.length) return { ok: false, msg: "Tick the products first." };
  const statusRaw = String(form.get("status") ?? "");
  const status = (["active", "draft", "archived"] as const).find((s) => s === statusRaw);
  const changes: Record<string, { amount: number | null; compareAt: number | null | undefined }> = {};
  for (const [k, v] of form.entries()) {
    const m = /^(price|was|clearwas)_([A-Z]{3})$/.exec(k);
    if (!m) continue;
    const c = m[2], raw = String(v).trim();
    changes[c] ??= { amount: null, compareAt: undefined };
    if (m[1] === "clearwas" && v === "on") changes[c].compareAt = null;
    else if (raw && m[1] !== "clearwas") {
      const a = n(raw);
      if (a == null || a < 0) return { ok: false, msg: `${raw} isn't a price. Use a number like 49 or 49.99.` };
      if (m[1] === "price") changes[c].amount = toMinor(a, c);
      else if (changes[c].compareAt !== null) changes[c].compareAt = toMinor(a, c);
    }
  }
  const priceCur = Object.entries(changes).filter(([, ch]) => ch.amount != null || ch.compareAt !== undefined);
  if (!status && !priceCur.length) return { ok: false, msg: "Choose a status or type a price to change." };
  const before = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await productSnapshot(id)] as const)));
  const found = ids.filter((id) => before[id]);
  for (const id of found) {
    if (status) await db().update(t.products).set({ status }).where(eq(t.products.id, id));
    for (const [c, ch] of priceCur) {
      const [cur] = await db().select().from(t.productPrices).where(and(eq(t.productPrices.productId, id), eq(t.productPrices.currency, c)));
      const amount = ch.amount ?? cur?.amount;
      if (amount == null) continue; // no price in this currency yet and none typed: a "was" price alone means nothing
      let compareAt = ch.compareAt === undefined ? cur?.compareAt ?? null : ch.compareAt;
      if (compareAt != null && compareAt <= amount) compareAt = null; // a "was" price only shows when higher
      await db().insert(t.productPrices).values({ productId: id, currency: c, amount, compareAt })
        .onConflictDoUpdate({ target: [t.productPrices.productId, t.productPrices.currency], set: { amount, compareAt } });
    }
  }
  const after = Object.fromEntries(await Promise.all(found.map(async (id) => [id, await productSnapshot(id)] as const)));
  const what = [status && `status ${status}`, ...priceCur.map(([c, ch]) => [ch.amount != null && `${c} price`, ch.compareAt === null ? `${c} was cleared` : ch.compareAt != null && `${c} was`].filter(Boolean).join(", "))].filter(Boolean).join("; ");
  await logActivity(me, { area: "products", action: "bulk edited", entity: `${found.length} product${found.length === 1 ? "" : "s"}`,
    summary: `Bulk edit of ${found.length} product${found.length === 1 ? "" : "s"}: ${what}`,
    before: Object.fromEntries(found.map((id) => [before[id]!.handle, { status: before[id]!.status, prices: before[id]!.prices }])),
    after: Object.fromEntries(found.map((id) => [after[id]!.handle, { status: after[id]!.status, prices: after[id]!.prices }])) });
  revalidatePath("/admin/products");
  return { ok: true, msg: `Changed ${found.length} product${found.length === 1 ? "" : "s"}: ${what}.` };
}

/** Saves the rate helper's exchange rates and rounding. They only fill the product form; no price changes here. */
export async function saveRatesAction(_: BulkProductResult, form: FormData): Promise<BulkProductResult> {
  const me = await requireAdmin("products");
  const rates: Record<string, number> = {};
  for (const [k, v] of form.entries()) {
    const m = /^rate_([A-Z]{3})$/.exec(k);
    if (!m || !String(v).trim()) continue;
    const r = n(String(v));
    if (r == null || r <= 0 || r > 100000) return { ok: false, msg: `${String(v)} isn't a rate for ${m[1]}. Use a number above 0, like 1.02.` };
    rates[m[1]] = r;
  }
  const round = form.get("round") === "00" ? "00" : "99";
  const before = { rates: await getSetting("fx_rates"), round: await getSetting("fx_round") };
  await setSetting("fx_rates", rates, me.name || me.email || "Owner");
  await setSetting("fx_round", round, me.name || me.email || "Owner");
  await logActivity(me, { area: "products", action: "edited", entity: "Exchange rates", summary: `Set the price helper's rates: ${Object.entries(rates).map(([c, r]) => `${c} ${r}`).join(", ") || "from today's prices"}, rounded to .${round}`, before, after: { rates, round } });
  revalidatePath("/admin/products/rates");
  return { ok: true, msg: "Saved." };
}
