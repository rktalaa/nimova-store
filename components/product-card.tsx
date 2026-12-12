import Link from "next/link";
import { money } from "@/lib/money";
import type { ProductView } from "@/lib/store";

export function ProductCard({ p, currency }: { p: ProductView; currency: string }) {
  const img = p.images[0];
  return (
    <Link className="card" href={`/products/${p.handle}`}>
      <div className="ph">{img && <img src={img.url} alt={img.alt ?? p.title} loading="lazy" />}</div>
      <h3>{p.title}</h3>
      {p.price != null && <span className="price">{money(p.price, currency)}</span>}
    </Link>
  );
}
