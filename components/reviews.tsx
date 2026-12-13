import Link from "next/link";
import type { Review, Summary } from "@/lib/reviews";
import { SORTS } from "@/lib/reviews";
import { HelpfulButton } from "./review-helpful";
import { Stars } from "./stars";
export { Stars };

/** The short line under a product title: stars, average and how many ratings, linking down to the reviews. */
export function RatingLine({ s }: { s: Summary }) {
  if (!s.count) return null;
  return (
    <a href="#reviews" className="rv-line">
      <Stars value={s.average} />
      <b>{s.average.toFixed(1)}</b>
      <span>{s.count} {s.count === 1 ? "rating" : "ratings"}{s.reviews ? ` · ${s.reviews} ${s.reviews === 1 ? "review" : "reviews"}` : ""}</span>
    </a>
  );
}

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });
const COUNTRY: Record<string, string> = { AE: "United Arab Emirates", SA: "Saudi Arabia" };

type Filter = { sort?: string; stars?: number; photos?: boolean };

/** The whole reviews section on a product page: summary, breakdown, photos, filters and the list. */
export function ProductReviews({ handle, s, list, f, write }: {
  handle: string; s: Summary; list: Review[]; f: Filter;
  write: { link?: string; reviewed?: boolean; bought: boolean; signedIn: boolean };
}) {
  const q = (x: Filter) => {
    const p = new URLSearchParams();
    const m = { ...f, ...x };
    if (m.sort && m.sort !== "helpful") p.set("sort", m.sort);
    if (m.stars) p.set("stars", String(m.stars));
    if (m.photos) p.set("photos", "1");
    const qs = p.toString();
    return `/products/${handle}${qs ? `?${qs}` : ""}#reviews`;
  };
  const allPhotos = list.flatMap((r) => r.photos.map((url) => ({ url, id: r.id }))).slice(0, 12);
  const filtered = !!(f.stars || f.photos);
  return (
    <section className="band rv" id="reviews" style={{ paddingTop: 0 }}>
      <h2>Ratings and reviews</h2>
      <div className={s.count ? "rv-top" : "rv-top rv-empty"}>
        <div className="rv-sum">
          {s.count ? (<>
            <div className="rv-big"><b>{s.average.toFixed(1)}</b><div><Stars value={s.average} size={22} /><span>{s.count} {s.count === 1 ? "rating" : "ratings"}</span></div></div>
            <div className="rv-bars">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = s.stars[n - 1];
                const pct = s.count ? Math.round((c / s.count) * 100) : 0;
                return (
                  <Link key={n} href={q({ stars: f.stars === n ? undefined : n })} className={f.stars === n ? "on" : undefined} aria-label={`${n} stars: ${pct}%`}>
                    <span>{n} ★</span><i><em style={{ width: `${pct}%` }} /></i><span>{pct}%</span>
                  </Link>
                );
              })}
            </div>
            {(s.quality != null || s.value != null || s.recommend != null) && (
              <div className="rv-attrs">
                {s.quality != null && <div><span>Quality</span><Stars value={s.quality} size={14} /><b>{s.quality.toFixed(1)}</b></div>}
                {s.value != null && <div><span>Value for money</span><Stars value={s.value} size={14} /><b>{s.value.toFixed(1)}</b></div>}
                {s.recommend != null && <p className="date">{s.recommend}% would recommend it to a friend</p>}
              </div>
            )}
          </>) : <p className="date" style={{ margin: 0 }}>No ratings yet. Reviews come only from customers who bought this product and received it.</p>}
          <div className="rv-write">
            <h3>Share your thoughts</h3>
            {write.link ? (<><p className="date">You bought this. Tell other parents how it went.</p><Link className="btn alt" href={write.link}>Write a review</Link></>)
              : write.reviewed ? <p className="date">Thanks, you&apos;ve already reviewed this product.</p>
              : write.signedIn ? <p className="date">You can review this product once an order with it has been delivered to you.</p>
              : <p className="date">Bought it? <Link href="/account/login">Sign in</Link> to review it once it&apos;s delivered, or use the link in your delivery email.</p>}
          </div>
        </div>
        <div className="rv-main">
          {allPhotos.length > 0 && !filtered && (
            <div className="rv-photos">
              <h3>Customer photos</h3>
              <div>{allPhotos.map((p, i) => <a key={i} href={`#review-${p.id}`}><img src={p.url} alt="Photo from a customer review" loading="lazy" /></a>)}</div>
            </div>
          )}
          {s.count > 0 && (
            <div className="rv-tools">
              <div className="chips" style={{ margin: 0 }}>
                <Link href={q({ stars: undefined, photos: undefined })} className={!filtered ? "on" : undefined}>All</Link>
                {s.photos > 0 && <Link href={q({ photos: !f.photos || undefined })} className={f.photos ? "on" : undefined}>With photos</Link>}
                {f.stars ? <Link href={q({ stars: undefined })} className="on">{f.stars} star ✕</Link> : null}
              </div>
              <nav className="rv-sort" aria-label="Sort reviews">
                {SORTS.map((x) => <Link key={x.key} href={q({ sort: x.key })} className={(f.sort ?? "helpful") === x.key ? "on" : undefined}>{x.label}</Link>)}
              </nav>
            </div>
          )}
          {list.map((r) => <ReviewCard key={r.id} r={r} />)}
          {s.count > 0 && !list.length && <p className="date">No reviews match. <Link href={q({ stars: undefined, photos: undefined })}>Show all</Link></p>}
        </div>
      </div>
    </section>
  );
}

export function ReviewCard({ r, preview }: { r: Review; preview?: boolean }) {
  return (
    <article className="rv-card" id={`review-${r.id}`}>
      <div className="rv-who"><b>{r.name}</b>{r.country && COUNTRY[r.country] ? <span>{COUNTRY[r.country]}</span> : null}</div>
      <div className="rv-head">
        <Stars value={r.rating} />
        {r.title && <b>{r.title}</b>}
      </div>
      <p className="date">Reviewed on {day(r.createdAt)}{r.verified && <span className="rv-ver">✓ Verified purchase</span>}</p>
      {(r.quality || r.value) && (
        <p className="rv-sub">{r.quality ? <span>Quality <Stars value={r.quality} size={12} /></span> : null}{r.value ? <span>Value <Stars value={r.value} size={12} /></span> : null}</p>
      )}
      {r.body && <p className="rv-body">{r.body}</p>}
      {r.photos.length > 0 && <div className="rv-pics">{r.photos.map((u) => <a key={u} href={u} target="_blank" rel="noopener"><img src={u} alt="Photo from this review" loading="lazy" /></a>)}</div>}
      {r.reply && <div className="rv-reply"><b>Reply from Nimova</b><p>{r.reply}</p></div>}
      {!preview && r.body && <HelpfulButton id={r.id} count={r.helpful} />}
    </article>
  );
}
