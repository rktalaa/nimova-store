import Link from "next/link";
import { money } from "@/lib/money";
import type { ProductView } from "@/lib/store";
import { Stars } from "./stars";

export function ProductCard({ p, currency, rating }: { p: ProductView; currency: string; rating?: { average: number; count: number } }) {
  const [img, alt2] = p.images;
  return (
    <Link className="card" href={`/products/${p.handle}`}>
      <div className={alt2 ? "ph has-alt" : "ph"}>
        {img && <img src={img.url} alt={img.alt ?? p.title} loading="lazy" />}
        {alt2 && <img className="alt" src={alt2.url} alt="" aria-hidden loading="lazy" />}
      </div>
      <h3>{p.title}</h3>
      {rating && rating.count > 0 && <span className="rv-mini"><Stars value={rating.average} size={13} /> <span>{rating.count}</span></span>}
      {p.price != null && <span className="price">{money(p.price, currency)}</span>}
    </Link>
  );
}
