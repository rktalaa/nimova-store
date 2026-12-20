import { asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { parseCsv, toCsv } from "./csv";
import { minorPerUnit, toMinor } from "./money";
import { copyImage, okImageUrl, okVideoUrl } from "./upload";
import { listWarehouses, setOnHand } from "./admin-stock";

export class CatalogError extends Error {}

/** Currencies the store prices in (from countries), and the active warehouses (from the Warehouses tab, plus codes still in use). */
export async function catalogSetup() {
  const [countries, whs] = await Promise.all([
    db().select().from(t.countries).orderBy(asc(t.countries.sortOrder)),
    listWarehouses(),
  ]);
  const currencies = [...new Set(countries.map((c) => c.currency))];
  const warehouses = whs.filter((w) => w.active).map((w) => w.code);
  return { currencies, warehouses };
}

export type AdminProduct = typeof t.products.$inferSelect & {
  images: { url: string; alt: string | null }[];
  prices: Record<string, { amount: number; compareAt: number | null }>;
  stock: Record<string, number>;
};

export async function adminProducts(ids?: number[]): Promise<AdminProduct[]> {
  const rows = await db().select().from(t.products).where(ids ? inArray(t.products.id, ids) : undefined).orderBy(asc(t.products.sortOrder), asc(t.products.id));
  if (!rows.length) return [];
  const pid = rows.map((r) => r.id);
  const [images, prices, stock] = await Promise.all([
    db().select().from(t.productImages).where(inArray(t.productImages.productId, pid)).orderBy(asc(t.productImages.position)),
    db().select().from(t.productPrices).where(inArray(t.productPrices.productId, pid)),
    db().select().from(t.inventory).where(inArray(t.inventory.productId, pid)),
  ]);
  return rows.map((p) => ({
    ...p,
    images: images.filter((i) => i.productId === p.id).map(({ url, alt }) => ({ url, alt })),
    prices: Object.fromEntries(prices.filter((x) => x.productId === p.id).map((x) => [x.currency, { amount: x.amount, compareAt: x.compareAt }])),
    stock: Object.fromEntries(stock.filter((x) => x.productId === p.id).map((x) => [x.warehouseCode, x.onHand])),
  }));
}

const handleRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const productSchema = z.object({
  id: z.number().int().positive().optional(),
  handle: z.string().max(120).regex(handleRe, "The web address can use only lowercase letters, numbers and dashes."),
  sku: z.string().min(1, "Add a SKU.").max(80),
  title: z.string().min(1, "Add a title.").max(200),
  productType: z.string().max(80).nullable(),
  ageFrom: z.string().max(20).nullable(),
  status: z.enum(["active", "draft", "archived"]),
  sortOrder: z.number().int().min(0).max(100000),
  lead: z.string().max(300).nullable(),
  points: z.array(z.string().min(1).max(300)).max(20),
  body: z.string().max(5000).nullable(),
  weightGrams: z.number().int().min(0).max(1000000).nullable(),
  tags: z.array(z.string().min(1).max(60)).max(40),
  images: z.array(z.object({ url: z.string().max(1000).refine(okImageUrl, "Image links must start with https:// or /."), alt: z.string().max(200).nullable() })).max(20),
  prices: z.record(z.string().regex(/^[A-Z]{3}$/), z.object({ amount: z.number().int().min(0), compareAt: z.number().int().min(0).nullable() })),
  stock: z.record(z.string().min(1).max(40), z.number().int().min(0).max(10000000)).optional(),
  videos: z.array(z.string().max(1000).refine(okVideoUrl, "Videos must be an https link to an MP4, WebM or MOV file, or a YouTube or Vimeo page.")).max(10).optional(),
  // --- admin stream: stock alert, packed size and search fields (left alone when not given) ---
  extra: z.object({
    lowStockAt: z.number().int().min(0).max(100000).nullable(),
    lengthMm: z.number().int().min(0).max(10000).nullable(),
    widthMm: z.number().int().min(0).max(10000).nullable(),
    heightMm: z.number().int().min(0).max(10000).nullable(),
    seoTitle: z.string().max(120, "Keep the search title under 120 characters (about 60 shows in Google).").nullable(),
    seoDescription: z.string().max(320, "Keep the search description under 320 characters (about 155 shows in Google).").nullable(),
  }).partial().optional(),
  // --- end admin stream ---
  // Set from the product form only; the CSV import leaves them as they are.
  pairsWith: z.array(z.string().max(120).regex(handleRe, "Pick \"Pairs well with\" products from the list.")).max(8, "Pick up to 8 products to pair with.").optional(),
  sizeGuide: z.string().max(3000).nullable().optional(),
  materials: z.string().max(3000).nullable().optional(),
  care: z.string().max(3000).nullable().optional(),
  faq: z.array(z.object({ q: z.string().min(1, "Each question needs words.").max(300), a: z.string().min(1, "Each question needs an answer.").max(2000) })).max(20).optional(),
});
export type ProductInput = z.infer<typeof productSchema>;

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);

/** Creates or updates one product with its images, prices and stock. Matches by id, else by web address. */
export async function saveProduct(raw: ProductInput, stockReason = "Product edit") {
  const p = productSchema.parse(raw);
  const fields = {
    handle: p.handle, sku: p.sku, title: p.title, productType: p.productType, ageFrom: p.ageFrom, status: p.status, sortOrder: p.sortOrder,
    lead: p.lead, points: p.points, body: p.body, weightGrams: p.weightGrams, tags: p.tags,
    ...(p.videos ? { videos: p.videos } : {}), // left alone when not given (CSV import)
    ...(p.extra ?? {}), // admin stream: stock alert, packed size, search fields; only the ones given
    ...(p.pairsWith ? { pairsWith: p.pairsWith } : {}),
    ...(p.sizeGuide !== undefined ? { sizeGuide: p.sizeGuide } : {}),
    ...(p.materials !== undefined ? { materials: p.materials } : {}),
    ...(p.care !== undefined ? { care: p.care } : {}),
    ...(p.faq ? { faq: p.faq } : {}),
  };
  const clash = await db().select({ id: t.products.id, handle: t.products.handle, sku: t.products.sku }).from(t.products)
    .where(inArray(t.products.handle, [p.handle]));
  const skuClash = await db().select({ id: t.products.id }).from(t.products).where(eq(t.products.sku, p.sku));
  let id = p.id ?? clash[0]?.id;
  if (p.id && clash[0] && clash[0].id !== p.id) throw new CatalogError(`Another product already uses the web address ${p.handle}.`);
  if (skuClash[0] && skuClash[0].id !== id) throw new CatalogError(`Another product already uses SKU ${p.sku}.`);
  const created = !id;
  if (id) await db().update(t.products).set(fields).where(eq(t.products.id, id));
  else id = (await db().insert(t.products).values(fields).returning({ id: t.products.id }))[0].id;

  await db().delete(t.productImages).where(eq(t.productImages.productId, id));
  if (p.images.length) await db().insert(t.productImages).values(p.images.map((im, i) => ({ productId: id!, url: im.url, alt: im.alt, position: i })));
  await db().delete(t.productPrices).where(eq(t.productPrices.productId, id));
  const prices = Object.entries(p.prices);
  if (prices.length) await db().insert(t.productPrices).values(prices.map(([currency, v]) => ({ productId: id!, currency, amount: v.amount, compareAt: v.compareAt })));
  // Stock is only touched when given, and each change is logged in stock moves.
  for (const [w, qty] of Object.entries(p.stock ?? {})) await setOnHand(id, w, qty, stockReason);
  return { id, created };
}

// ---------- CSV import and export ----------

const list = (s: string) => s.split("|").map((x) => x.trim()).filter(Boolean);
const num = (s: string | undefined) => (s && s.trim() !== "" && !Number.isNaN(Number(s)) ? Number(s) : null);

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'");
/** Shopify keeps descriptions as HTML; the store shows bullet points and plain text. */
function fromHtml(html: string) {
  const points = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => decode(m[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim()).filter(Boolean);
  const body = decode(html.replace(/<li[^>]*>[\s\S]*?<\/li>/gi, " ").replace(/<(br|\/p|\/h\d|\/div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " "))
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n\n");
  return { points: points.slice(0, 20), body: body.slice(0, 5000) || null };
}

/** The admin stream's columns from a template row. A column that is missing or empty leaves the field as it is. */
function templateExtras(r: Record<string, string>): ProductInput["extra"] {
  const mm = (k: string) => (num(r[k]) == null ? undefined : Math.round(num(r[k])! * 10));
  const out: NonNullable<ProductInput["extra"]> = {};
  if (mm("length_cm") != null) out.lengthMm = mm("length_cm");
  if (mm("width_cm") != null) out.widthMm = mm("width_cm");
  if (mm("height_cm") != null) out.heightMm = mm("height_cm");
  if (num(r.low_stock_at) != null) out.lowStockAt = Math.max(0, Math.round(num(r.low_stock_at)!));
  if (r.seo_title) out.seoTitle = r.seo_title;
  if (r.seo_description) out.seoDescription = r.seo_description;
  return out;
}

export type ImportResult = { created: string[]; updated: string[]; skipped: string[]; warnings: string[] };

/** Reads either a Shopify product export or the store's own template, and adds or updates products by web address. */
export async function importProducts(text: string, opts: { shopifyCurrency: string; copyImages: boolean }): Promise<ImportResult> {
  const rows = parseCsv(text);
  const res: ImportResult = { created: [], updated: [], skipped: [], warnings: [] };
  if (!rows.length) { res.skipped.push("The file has no rows."); return res; }
  if (rows.length > 5000) { res.skipped.push("The file has more than 5,000 rows. Split it into smaller files."); return res; }
  const existing = await adminProducts();
  const byHandle = new Map(existing.map((p) => [p.handle, p]));
  const inputs: { line: string; p: ProductInput }[] = [];
  const setup = await catalogSetup();
  const knownCur = new Set(setup.currencies), knownWh = new Set(setup.warehouses);
  const bad = new Set<string>();

  if ("Handle" in rows[0] && "Variant Price" in rows[0]) {
    const cur = opts.shopifyCurrency;
    if (!knownCur.has(cur)) { res.skipped.push(`The store has no ${cur} prices set up. Pick one of: ${setup.currencies.join(", ")}.`); return res; }
    const wh = setup.warehouses[0];
    let stockNote = false;
    const groups = new Map<string, Record<string, string>[]>();
    for (const r of rows) if (r.Handle) groups.set(r.Handle, [...(groups.get(r.Handle) ?? []), r]);
    for (const [handle, g] of groups) {
      const head = g.find((r) => r.Title) ?? g[0];
      const variants = g.filter((r) => r["Variant Price"]);
      if (variants.length > 1) res.warnings.push(`${handle}: has ${variants.length} variants; only the first came over. Add the others as their own products.`);
      const v = variants[0] ?? head;
      const old = byHandle.get(slug(handle));
      const imgs = g.filter((r) => r["Image Src"]).sort((a, b) => (num(a["Image Position"]) ?? 0) - (num(b["Image Position"]) ?? 0));
      const { points, body } = fromHtml(head["Body (HTML)"] ?? "");
      const status = (head.Status || (head.Published?.toLowerCase() === "true" ? "active" : "draft")).toLowerCase();
      const price = num(v["Variant Price"]);
      if (price == null) { res.skipped.push(`${handle}: no price.`); continue; }
      const compare = num(v["Variant Compare At Price"]);
      inputs.push({ line: handle, p: {
        id: old?.id, handle: slug(handle), sku: v["Variant SKU"] || old?.sku || `SKU-${slug(handle)}`.toUpperCase().slice(0, 80), title: head.Title || old?.title || handle,
        productType: head.Type || old?.productType || null, ageFrom: old?.ageFrom ?? null,
        status: (["active", "draft", "archived"].includes(status) ? status : "draft") as ProductInput["status"],
        sortOrder: old?.sortOrder ?? 0, lead: old?.lead ?? null, points: points.length ? points : old?.points ?? [], body: body ?? old?.body ?? null,
        weightGrams: num(v["Variant Grams"]) ?? old?.weightGrams ?? null,
        tags: (head.Tags ?? "").split(",").map((x) => x.trim()).filter(Boolean),
        images: imgs.length ? imgs.map((r) => ({ url: r["Image Src"], alt: r["Image Alt Text"] || null })) : old?.images ?? [],
        prices: { ...(old?.prices ?? {}), [cur]: { amount: toMinor(price, cur), compareAt: compare != null && compare > price ? toMinor(compare, cur) : null } },
        stock: { ...(old?.stock ?? {}), ...(wh && num(v["Variant Inventory Qty"]) != null ? { [wh]: Math.max(0, Math.round(num(v["Variant Inventory Qty"])!)) } : {}) },
      } });
      if (wh && num(v["Variant Inventory Qty"]) != null) stockNote = true;
    }
    if (stockNote && setup.warehouses.length > 1) res.warnings.push(`Shopify stock went to warehouse ${wh}. Move it in Inventory if it belongs elsewhere.`);
  } else if ("handle" in rows[0]) {
    rows.forEach((r, i) => {
      const line = `Row ${i + 2}${r.handle ? ` (${r.handle})` : ""}`;
      const old = byHandle.get(r.handle);
      const prices: ProductInput["prices"] = { ...(old?.prices ?? {}) };
      const stock: ProductInput["stock"] = { ...(old?.stock ?? {}) };
      for (const [k, v] of Object.entries(r)) {
        const pm = k.match(/^price_([A-Za-z]{3})$/);
        if (pm && v !== "") {
          const c = pm[1].toUpperCase(), a = num(v), cmp = num(r[`compare_${pm[1]}`]);
          if (!knownCur.has(c)) { bad.add(`price_${pm[1]}`); continue; }
          if (a == null) continue;
          prices[c] = { amount: toMinor(a, c), compareAt: cmp != null && cmp > a ? toMinor(cmp, c) : null };
        }
        const sm = k.match(/^stock_(.+)$/);
        if (sm && v !== "" && !knownWh.has(sm[1])) { bad.add(k); continue; }
        if (sm && v !== "" && num(v) != null) stock[sm[1]] = Math.max(0, Math.round(num(v)!));
      }
      const pick = (k: string, fallback: string | null | undefined) => (k in r && r[k] !== "" ? r[k] : fallback ?? null);
      inputs.push({ line, p: {
        id: old?.id, handle: r.handle, sku: pick("sku", old?.sku) ?? "", title: pick("title", old?.title) ?? "",
        productType: pick("type", old?.productType), ageFrom: pick("age", old?.ageFrom),
        status: (pick("status", old?.status) ?? "draft") as ProductInput["status"],
        sortOrder: num(r.sort) ?? old?.sortOrder ?? 0, lead: pick("lead", old?.lead),
        points: "points" in r && r.points !== "" ? list(r.points) : old?.points ?? [], body: pick("body", old?.body),
        weightGrams: num(r.weight_grams) ?? old?.weightGrams ?? null,
        tags: "tags" in r && r.tags !== "" ? list(r.tags) : old?.tags ?? [],
        images: "images" in r && r.images !== "" ? list(r.images).map((url) => ({ url, alt: null })) : old?.images ?? [],
        prices, stock,
        ...("videos" in r && r.videos !== "" ? { videos: list(r.videos) } : {}),
        extra: templateExtras(r),
      } });
    });
  } else {
    res.skipped.push("This file isn't a Shopify product export or the store's template. Download the template to see the columns.");
    return res;
  }
  if (bad.size) res.warnings.push(`Ignored columns the store doesn't know: ${[...bad].join(", ")}. Currencies: ${setup.currencies.join(", ")}. Warehouses: ${setup.warehouses.join(", ")}.`);

  for (const { line, p } of inputs) {
    try {
      if (opts.copyImages) p.images = await Promise.all(p.images.map(async (im) => ({ ...im, url: im.url.includes("cdn.shopify.com") ? await copyImage(im.url, "products") : im.url })));
      const r = await saveProduct(p, "CSV import");
      (r.created ? res.created : res.updated).push(p.handle);
    } catch (e) {
      const msg = e instanceof z.ZodError ? e.issues.map((x) => x.message).join("; ") : e instanceof CatalogError ? e.message : "couldn't be saved";
      res.skipped.push(`${line}: ${msg}`);
    }
  }
  return res;
}

/** The template's own columns, before the price and stock columns. Export, template and import all use these. */
export const TEMPLATE_COLUMNS = ["handle", "sku", "title", "type", "age", "status", "sort", "lead", "points", "body", "weight_grams", "tags", "images",
  "videos", "length_cm", "width_cm", "height_cm", "low_stock_at", "seo_title", "seo_description"];

/** The whole catalog in the template's columns, so it can be edited in a sheet and uploaded back. */
export async function exportProducts() {
  const [{ currencies, warehouses }, products] = await Promise.all([catalogSetup(), adminProducts()]);
  const major = (v: number | null | undefined, c: string) => (v == null ? "" : v / minorPerUnit(c));
  const cm = (mm: number | null) => (mm == null ? "" : mm / 10);
  const header = [...TEMPLATE_COLUMNS, ...currencies.flatMap((c) => [`price_${c}`, `compare_${c}`]), ...warehouses.map((w) => `stock_${w}`)];
  const rows = products.map((p) => [p.handle, p.sku, p.title, p.productType, p.ageFrom, p.status, p.sortOrder, p.lead, p.points.join(" | "), p.body,
    p.weightGrams, p.tags.join(" | "), p.images.map((i) => i.url).join(" | "), p.videos.join(" | "),
    cm(p.lengthMm), cm(p.widthMm), cm(p.heightMm), p.lowStockAt ?? "", p.seoTitle ?? "", p.seoDescription ?? "",
    ...currencies.flatMap((c) => [major(p.prices[c]?.amount, c), major(p.prices[c]?.compareAt, c)]), ...warehouses.map((w) => p.stock[w] ?? "")]);
  return toCsv(header, rows);
}

export { slug };
