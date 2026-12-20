"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { CatalogError, importProducts, saveProduct, type ImportResult } from "@/lib/admin-catalog";
import { toMinor } from "@/lib/money";
import { UploadError, uploadImage } from "@/lib/upload";
import { logActivity, productSnapshot } from "@/lib/activity";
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
  pairsWith: z.array(z.string()).max(8).default([]),
  sizeGuide: z.string().default(""), materials: z.string().default(""), care: z.string().default(""),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).max(20).default([]),
});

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
  const me = await requireAdmin("products");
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
