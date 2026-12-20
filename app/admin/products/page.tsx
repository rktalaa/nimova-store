import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { adminProducts, catalogSetup } from "@/lib/admin-catalog";
import { stockByProduct } from "@/lib/admin-stock";
import { money } from "@/lib/money";
import { ProductList } from "./product-list";
import { waitlistCounts } from "@/lib/back-in-stock";

export const metadata = { title: "Products" };
export const dynamic = "force-dynamic";

export default async function Products() {
  await requireAdmin("products");
  const [products, { currencies }, stock, waiting] = await Promise.all([adminProducts(), catalogSetup(), stockByProduct(), waitlistCounts()]);
  const main = currencies[0] ?? "AED";
  const many = stock.warehouses.length > 1;
  return (
    <div className="wrap">
      <div className="row" style={{ alignItems: "center", marginTop: 8 }}>
        <h1>Products</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn sm" href="/admin/products/new">Add product</Link>
          <Link className="btn alt sm" href="/admin/products/import">Upload CSV</Link>
          <a className="btn alt sm" href="/admin/products/export">Download catalog</a>
          <Link className="btn alt sm" href="/admin/products/rates">Exchange rates</Link>
        </div>
      </div>
      <p className="date">Stock shows on hand and free to sell (on hand less what open orders hold){many ? " for each warehouse, then the total" : ""}. Change counts in <Link href="/admin/inventory">Inventory</Link>.</p>
      <ProductList main={main} currencies={currencies} warehouses={stock.warehouses} rows={products.map((p) => {
        const s = stock.byId.get(p.id);
        return {
          id: p.id, title: p.title, handle: p.handle, sku: p.sku, status: p.status, image: p.images[0]?.url ?? "",
          price: p.prices[main] ? money(p.prices[main].amount, main) : "Not set",
          stock: stock.warehouses.map((w) => ({ w, onHand: s?.cells[w]?.onHand ?? 0, free: s?.cells[w]?.free ?? 0 })),
          total: { onHand: s?.total.onHand ?? 0, free: s?.total.free ?? 0 }, low: !!s?.low && p.status === "active", lowAt: s?.lowAt ?? stock.lowDefault, waiting: waiting.get(p.id) ?? 0,
        };
      })} />
    </div>
  );
}
