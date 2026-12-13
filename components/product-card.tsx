import Link from "next/link";
import { money } from "@/lib/money";
import type { ProductView } from "@/lib/store";

export function ProductCard({ p, currency }: { p: ProductView; currency: string }) {
  const [img, alt2] = p.images;
  return (
    <Link className="card" href={`/products/${p.handle}`}>
      <div className={alt2 ? "ph has-alt" : "ph"}>
        {img && <img src={img.url} alt={img.alt ?? p.title} loading="lazy" />}
        {alt2 && <img className="alt" src={alt2.url} alt="" aria-hidden loading="lazy" />}
      </div>
      <h3>{p.title}</h3>
      {p.price != null && <span className="price">{money(p.price, currency)}</span>}
    </Link>
  );
}
