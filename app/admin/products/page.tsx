import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { adminProducts, catalogSetup } from "@/lib/admin-catalog";
import { money } from "@/lib/money";
import { waitlistCounts } from "@/lib/back-in-stock";

export const metadata = { title: "Products" };
export const dynamic = "force-dynamic";

export default async function Products() {
  await requireAdmin("products");
  const [products, { currencies }, waiting] = await Promise.all([adminProducts(), catalogSetup(), waitlistCounts()]);
  const main = currencies[0] ?? "AED";
  return (
    <div className="wrap">
      <div className="row" style={{ alignItems: "center", marginTop: 8 }}>
        <h1>Products</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn sm" href="/admin/products/new">Add product</Link>
          <Link className="btn alt sm" href="/admin/products/import">Upload CSV</Link>
          <a className="btn alt sm" href="/admin/products/export">Download catalog</a>
        </div>
      </div>
      <div className="panel" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th></th><th>Product</th><th>SKU</th><th>Status</th><th className="num">Price ({main})</th><th className="num">Stock</th><th className="num" title="Shoppers waiting for a back in stock email">Waiting</th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td style={{ width: 56 }}>{p.images[0] && <img src={p.images[0].url} alt="" width={48} height={48} style={{ objectFit: "cover", borderRadius: 6 }} />}</td>
                <td><Link href={`/admin/products/${p.id}`}><b>{p.title}</b></Link><br /><span className="date">/products/{p.handle}</span></td>
                <td>{p.sku}</td>
                <td><span className={`st ${p.status === "active" ? "delivered" : p.status === "archived" ? "cancelled" : ""}`}>{p.status}</span></td>
                <td className="num">{p.prices[main] ? money(p.prices[main].amount, main) : "Not set"}</td>
                <td className="num">{Object.values(p.stock).reduce((a, b) => a + b, 0)}</td>
                <td className="num">{waiting.get(p.id) ?? 0}</td>
              </tr>
            ))}
            {!products.length && <tr><td colSpan={7} className="date">No products yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
