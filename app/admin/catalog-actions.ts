"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { CatalogError, importProducts, saveProduct, type ImportResult } from "@/lib/admin-catalog";
import { toMinor } from "@/lib/money";
import { UploadError, uploadImage } from "@/lib/upload";

/** The product form sends one JSON payload with prices in normal units (AED 49, not 4900). */
const payloadSchema = z.object({
  id: z.number().int().positive().optional(),
  handle: z.string(), sku: z.string(), title: z.string(), productType: z.string(), ageFrom: z.string(),
  status: z.enum(["active", "draft", "archived"]), sortOrder: z.coerce.number().int().catch(0),
  lead: z.string(), points: z.string(), body: z.string(), weightGrams: z.string(), tags: z.string(),
  images: z.array(z.object({ url: z.string(), alt: z.string() })),
  prices: z.record(z.string(), z.object({ amount: z.string(), compareAt: z.string() })),
  stock: z.record(z.string(), z.string()),
});

const n = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s));
const orNull = (s: string) => s.trim() || null;

export async function saveProductAction(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin("catalog");
  let id: number;
  try {
    const p = payloadSchema.parse(JSON.parse(String(form.get("payload") ?? "{}")));
    const prices: Record<string, { amount: number; compareAt: number | null }> = {};
    for (const [c, v] of Object.entries(p.prices)) {
      const a = n(v.amount);
      if (a == null) continue;
      if (a < 0) return `The ${c} price can't be negative.`;
      const cmp = n(v.compareAt);
      prices[c] = { amount: toMinor(a, c), compareAt: cmp != null && cmp > a ? toMinor(cmp, c) : null };
    }
    const stock: Record<string, number> = {};
    for (const [w, v] of Object.entries(p.stock)) { const q = n(v); if (q != null) stock[w] = Math.max(0, Math.round(q)); }
    const saved = await saveProduct({
      id: p.id, handle: p.handle.trim(), sku: p.sku.trim(), title: p.title.trim(), productType: orNull(p.productType), ageFrom: orNull(p.ageFrom),
      status: p.status, sortOrder: p.sortOrder, lead: orNull(p.lead), body: orNull(p.body),
      points: p.points.split("\n").map((x) => x.trim()).filter(Boolean),
      tags: p.tags.split(",").map((x) => x.trim()).filter(Boolean),
      weightGrams: n(p.weightGrams) == null ? null : Math.round(n(p.weightGrams)!),
      images: p.images.filter((i) => i.url.trim()).map((i) => ({ url: i.url.trim(), alt: orNull(i.alt) })),
      prices, stock,
    });
    id = saved.id;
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
  await requireAdmin("catalog");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose an image first." };
  try {
    return { url: await uploadImage(file, String(form.get("folder") ?? "images").replace(/[^a-z]/g, "") || "images") };
  } catch (e) {
    if (e instanceof UploadError) return { error: e.message };
    console.error(e);
    return { error: "The upload didn't work. Try again, or paste an image link." };
  }
}

export async function importAction(_: ImportResult | { error: string } | null, form: FormData): Promise<ImportResult | { error: string }> {
  await requireAdmin("catalog");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file first." };
  if (file.size > 3 * 1024 * 1024) return { error: "The file must be under 3 MB." };
  const cur = String(form.get("currency") ?? "AED").toUpperCase();
  if (!/^[A-Z]{3}$/.test(cur)) return { error: "Pick the currency of the Shopify prices." };
  const res = await importProducts(await file.text(), { shopifyCurrency: cur, copyImages: form.get("copyImages") === "on" });
  revalidatePath("/admin/products");
  return res;
}
