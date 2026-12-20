import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { adminProducts, catalogSetup } from "@/lib/admin-catalog";
import { minorPerUnit } from "@/lib/money";
import { blobReady, uploadsReady } from "@/lib/upload";
import { ProductForm, type FormProduct } from "../product-form";
import { BASE, helperRates } from "@/lib/fx";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("products");
  const [{ id }, sp, setup] = await Promise.all([params, searchParams, catalogSetup()]);
  const isNew = id === "new";
  const all = await adminProducts();
  const p = isNew ? null : all.find((x) => x.id === (Number(id) || 0));
  if (!isNew && !p) notFound();
  const major = (v: number | null | undefined, c: string) => (v == null ? "" : String(v / minorPerUnit(c)));
  const currencies = [...new Set([...setup.currencies, ...Object.keys(p?.prices ?? {})])];
  const warehouses = [...new Set([...setup.warehouses, ...Object.keys(p?.stock ?? {})])];
  const init: FormProduct = {
    id: p?.id, handle: p?.handle ?? "", sku: p?.sku ?? "", title: p?.title ?? "", productType: p?.productType ?? "", ageFrom: p?.ageFrom ?? "",
    status: (p?.status as FormProduct["status"]) ?? "draft", sortOrder: p?.sortOrder ?? 0, lead: p?.lead ?? "", points: (p?.points ?? []).join("\n"),
    body: p?.body ?? "", weightGrams: p?.weightGrams == null ? "" : String(p.weightGrams), tags: (p?.tags ?? []).join(", "),
    images: (p?.images ?? []).map((i) => ({ url: i.url, alt: i.alt ?? "" })),
    videos: p?.videos ?? [],
    pairsWith: p?.pairsWith ?? [], sizeGuide: p?.sizeGuide ?? "", materials: p?.materials ?? "", care: p?.care ?? "", faq: p?.faq ?? [],
    prices: Object.fromEntries(currencies.map((c) => [c, { amount: major(p?.prices[c]?.amount, c), compareAt: major(p?.prices[c]?.compareAt, c) }])),
    stock: Object.fromEntries(warehouses.map((w) => [w, p?.stock[w] == null ? "" : String(p.stock[w])])),
    extra: {
      lowStockAt: p?.lowStockAt == null ? "" : String(p.lowStockAt),
      lengthCm: p?.lengthMm == null ? "" : String(p.lengthMm / 10), widthCm: p?.widthMm == null ? "" : String(p.widthMm / 10), heightCm: p?.heightMm == null ? "" : String(p.heightMm / 10),
      seoTitle: p?.seoTitle ?? "", seoDescription: p?.seoDescription ?? "",
    },
  };
  const [help, lowDefault] = await Promise.all([helperRates(currencies), getSetting("low_stock_default")]);
  return (
    <div className="wrap">
      <p style={{ marginTop: 20 }}><Link href="/admin/products">← Products</Link></p>
      <div className="row" style={{ alignItems: "center" }}>
        <h1 style={{ margin: "8px 0" }}>{isNew ? "New product" : p!.title}</h1>
        {p && p.status === "active" && <Link className="btn alt sm" href={`/products/${p.handle}`} target="_blank">View in store</Link>}
      </div>
      {sp.saved && <p className="off" style={{ background: "#d8efd5" }}>Saved.</p>}
      <ProductForm init={init} uploads={uploadsReady()} videoUploads={blobReady()} lowDefault={lowDefault}
        rateHelp={currencies.includes(BASE) ? { base: BASE, rates: help.rates, round: help.round } : undefined}
        others={all.filter((x) => x.id !== p?.id && x.status !== "archived").map((x) => ({ handle: x.handle, title: x.title, status: x.status }))} />
    </div>
  );
}
