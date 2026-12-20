import Link from "next/link";
import type { ProductView } from "@/lib/store";
import { Price } from "./price";
import { Stars } from "./stars";
import { WishButton } from "./wishlist";
import { optimized } from "@/lib/img";

/** What a card needs, so the wishlist page can build one from fresh JSON too. */
export type CardProduct = Pick<ProductView, "id" | "handle" | "title" | "images" | "ageFrom" | "price" | "compareAt" | "soldOut">;

export function ProductCard({ p, currency, rating }: { p: CardProduct; currency: string; rating?: { average: number; count: number } }) {
  const [img, alt2] = p.images;
  return (
    <div className={p.soldOut ? "card-w sold" : "card-w"}>
      <Link className="card" href={`/products/${p.handle}`}>
        <div className={alt2 ? "ph has-alt" : "ph"}>
          {img && <img {...optimized(img.url, "(max-width: 760px) 50vw, 320px")} alt={img.alt ?? p.title} loading="lazy" />}
          {alt2 && <img className="alt" {...optimized(alt2.url, "(max-width: 760px) 50vw, 320px")} alt="" aria-hidden loading="lazy" />}
          {p.ageFrom && !p.title.includes(p.ageFrom) && <span className="age">{p.ageFrom}</span>}
          {p.soldOut && <span className="sold-tag">Sold out</span>}
        </div>
        <h3>{p.title}</h3>
        {rating && rating.count > 0 && <span className="rv-mini"><Stars value={rating.average} size={13} /> <span>{rating.count}</span></span>}
        {p.price != null && <Price amount={p.price} was={p.compareAt} currency={currency} />}
      </Link>
      <WishButton handle={p.handle} title={p.title} />
    </div>
  );
}
