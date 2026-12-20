import Link from "next/link";
import { and, desc, eq, lte } from "drizzle-orm";
import { db, t } from "@/db";
import { listProducts, type Country } from "@/lib/store";
import { ProductCard } from "./product-card";
import { PostDate } from "./post-date";
import { CopyCode } from "./header-bits";
import { siteOffer } from "@/lib/discounts";
import { optimized } from "@/lib/img";
import { summaries } from "@/lib/reviews";

type Block = { id: number; type: string; data: Record<string, unknown> };
const s = (v: unknown) => (typeof v === "string" ? v : "");
/** The block's picture, swapped for its phone picture on small screens when one is uploaded. */
function Pic({ d, lazy, sizes = "100vw" }: { d: Record<string, unknown>; lazy?: boolean; sizes?: string }) {
  const img = <img {...optimized(s(d.image) || s(d.mobileImage), sizes)} alt="" loading={lazy ? "lazy" : undefined} fetchPriority={lazy ? undefined : "high"} />;
  if (!s(d.mobileImage)) return img;
  const m = optimized(s(d.mobileImage), "100vw");
  return <picture><source media="(max-width: 760px)" srcSet={m.srcSet ?? m.src} sizes={m.sizes} />{img}</picture>;
}
const ic = (d: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
/** Simple line icons for the values row, used in turn. */
const VALUE_ICONS = [
  ic("M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"),
  ic("M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4"),
  ic("M12 3l2.2 5.4L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.6L12 3z"),
  ic("M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0zM8 12h8M12 8v8"),
];
const SOON_COLOURS = ["#e8f0c4", "#f5e3d7", "#dcefdc", "#fbe7c9", "#e4ecf3", "#efe3f0"];

/** Draws the blocks that make up the home page. Each type matches a form in the Atlas Store section. */
export async function Blocks({ blocks, country }: { blocks: Block[]; country: Country }) {
  return <>{blocks.map((b) => <BlockView key={b.id} b={b} country={country} />)}</>;
}

async function BlockView({ b, country }: { b: Block; country: Country }) {
  const d = b.data;
  switch (b.type) {
    case "hero":
      if (s(d.style) === "offer") {
        const live = s(d.code) ? await siteOffer(country.code, country.currency) : null;
        const code = live && live.code === s(d.code) ? live.code : "";
        return (
          <section className="ho"><div className="wrap ho-in">
            <div className="ho-t">
              {s(d.eyebrow) && <span className="ho-eyebrow">{s(d.eyebrow)}</span>}
              <h1>{s(d.title)}</h1>
              {s(d.highlight) && <p className="ho-deal"><b>{s(d.highlight)}</b>{s(d.highlightSub) && <span>{s(d.highlightSub)}</span>}</p>}
              {s(d.text) && <p className="ho-text">{s(d.text)}</p>}
              <div className="ho-act">
                {s(d.ctaHref) && <Link className="btn ho-btn ho-stretch" href={s(d.ctaHref)}>{s(d.ctaLabel)}</Link>}
                {code && <CopyCode code={code} />}
              </div>
            </div>
            {s(d.image) && s(d.image2)
              ? <div className="ho-pic ho-merge"><img className="m1" {...optimized(s(d.image), "(max-width: 760px) 100vw, 50vw")} alt="" fetchPriority="high" /><img className="m2" {...optimized(s(d.image2), "(max-width: 760px) 100vw, 50vw")} alt="" /></div>
              : (s(d.image) || s(d.mobileImage)) && <div className="ho-pic"><Pic d={d} sizes="(max-width: 760px) 100vw, 50vw" /></div>}
          </div></section>
        );
      }
      return (
        s(d.ctaHref) ? (
          <Link className={s(d.mobileImage) ? "hero hero-link has-m" : "hero hero-link"} href={s(d.ctaHref)}>
            <Pic d={d} />
            <div className="txt"><div className="wrap">
              <h1>{s(d.title)}</h1><p>{s(d.text)}</p>
              {s(d.ctaLabel) && <span className="btn mint">{s(d.ctaLabel)}</span>}
            </div></div>
          </Link>
        ) : (
          <div className={s(d.mobileImage) ? "hero has-m" : "hero"}>
            <Pic d={d} />
            <div className="txt"><div className="wrap"><h1>{s(d.title)}</h1><p>{s(d.text)}</p></div></div>
          </div>
        )
      );
    case "products": {
      const list = await listProducts(country, Array.isArray(d.handles) ? (d.handles as string[]) : undefined);
      const ratings = await summaries(list.map((p) => p.id)).catch(() => new Map());
      return (
        <section className="band"><div className="wrap">
          <div className="row"><h2>{s(d.title)}</h2><Link className="more" href="/collections/all">View all <span aria-hidden>→</span></Link></div>
          <div className="rail">{list.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} rating={ratings.get(p.id)} />)}</div>
        </div></section>
      );
    }
    case "banner":
      return (
        s(d.ctaHref) ? (
          <Link className={`split split-link ${s(d.tone)} ${d.flip ? "flip" : ""}`} href={s(d.ctaHref)}>
            <Pic d={d} lazy sizes="(max-width: 760px) 100vw, 55vw" />
            <div className="t"><h2>{s(d.title)}</h2><p>{s(d.text)}</p>{s(d.ctaLabel) && <span className="btn">{s(d.ctaLabel)}</span>}</div>
          </Link>
        ) : (
          <div className={`split ${s(d.tone)} ${d.flip ? "flip" : ""}`}>
            <Pic d={d} lazy sizes="(max-width: 760px) 100vw, 55vw" />
            <div className="t"><h2>{s(d.title)}</h2><p>{s(d.text)}</p></div>
          </div>
        )
      );
    case "values":
      return (
        <section className="band"><div className="wrap values">
          {(d.items as [string, string][] ?? []).map(([h, x], i) => <div key={h} className="value"><span className="value-ic" aria-hidden>{VALUE_ICONS[i % VALUE_ICONS.length]}</span><h3>{h}</h3><p>{x}</p></div>)}
        </div></section>
      );
    case "journal": {
      const blog = s(d.blog) || "news";
      const posts = await db().select().from(t.posts).where(and(eq(t.posts.blog, blog), lte(t.posts.publishedAt, new Date()))).orderBy(desc(t.posts.publishedAt)).limit(4);
      if (!posts.length) return null;
      const [first, ...rest] = posts;
      return (
        <section className="band" style={{ background: "var(--soft)" }}><div className="wrap">
          <div className="row"><h2>{s(d.title)}</h2><Link className="more" href={`/blogs/${blog}`}>Read the journal <span aria-hidden>→</span></Link></div>
          <div className="journal">
            <Link className="feat" href={`/blogs/${blog}/${first.handle}`}>
              {first.coverUrl && <img {...optimized(first.coverUrl, "(max-width: 760px) 100vw, 600px")} alt="" loading="lazy" />}
              <h3 style={{ marginTop: 14, fontSize: 26, fontWeight: 400 }}>{first.title}</h3>
              <p className="date"><PostDate d={first.publishedAt} /></p><p>{first.summary}</p>
            </Link>
            <div className="side">{rest.map((p) => (
              <Link key={p.id} href={`/blogs/${blog}/${p.handle}`}>
                {p.coverUrl && <img {...optimized(p.coverUrl, "200px")} alt="" loading="lazy" />}
                <div><h3 style={{ fontSize: 18, fontFamily: "var(--font-body)" }}>{p.title}</h3><span className="date"><PostDate d={p.publishedAt} /></span></div>
              </Link>))}
            </div>
          </div>
        </div></section>
      );
    }
    case "soon": {
      const items = (Array.isArray(d.items) ? d.items : []).map((x) =>
        typeof x === "string" ? { title: x, image: "", href: "" } : { title: s((x as Record<string, unknown>)?.title), image: s((x as Record<string, unknown>)?.image), href: s((x as Record<string, unknown>)?.href) })
        .filter((x) => x.title);
      if (!items.length) return null;
      return (
        <section className="band"><div className="wrap">
          <div className="row"><h2>{s(d.title)}</h2></div>
          {(() => {
            const tileFor = (x: typeof items[number], i: number, copy = false) => {
              const tile = x.image
                ? <><div className="soon-pic"><img {...optimized(x.image, "(max-width: 760px) 50vw, 300px")} alt={copy ? "" : x.title} loading="lazy" /></div><span className="soon-name">{x.title}</span></>
                : <div className="soon" style={{ background: SOON_COLOURS[i % SOON_COLOURS.length] }}>
                    <span>{x.title}<small style={{ display: "block", font: "13px var(--font-body)", marginTop: 8 }}>Coming soon</small></span>
                  </div>;
              const key = `${copy ? "c" : "o"}${i}`;
              return x.href
                ? <Link key={key} href={x.href} className="soon-item" aria-hidden={copy || undefined} tabIndex={copy ? -1 : undefined}>{tile}</Link>
                : <div key={key} className="soon-item" aria-hidden={copy || undefined}>{tile}</div>;
            };
            // Five or more slide past on their own, like the old store's strip; fewer sit in a plain row.
            if (items.length < 5) return <div className="soon-row">{items.map((x, i) => tileFor(x, i))}</div>;
            return (
              <div className="marquee" style={{ ["--dur" as string]: `${items.length * 4}s` }}>
                <div className="marquee-track">{items.map((x, i) => tileFor(x, i))}{items.map((x, i) => tileFor(x, i, true))}</div>
              </div>
            );
          })()}
        </div></section>
      );
    }
    case "tiles": {
      // Two to four pictures in a row, each with a name and a link, e.g. a shop-by-age band.
      const tiles = (Array.isArray(d.items) ? d.items : []).map((x) => ({ image: s((x as Record<string, unknown>)?.image), title: s((x as Record<string, unknown>)?.title), href: s((x as Record<string, unknown>)?.href) }))
        .filter((x) => x.image || x.title).slice(0, 4);
      if (!tiles.length) return null;
      return (
        <section className="band"><div className="wrap">
          {s(d.title) && <div className="row"><h2>{s(d.title)}</h2></div>}
          <div className={`tiles n${tiles.length}`} style={{ ["--n" as string]: tiles.length }}>
            {tiles.map((x, i) => {
              const inner = <>
                <div className="tile-pic">{x.image && <img {...optimized(x.image, `(max-width: 760px) ${tiles.length === 3 && i === 0 ? "100vw" : "50vw"}, ${Math.round(100 / tiles.length)}vw`)} alt="" loading="lazy" />}</div>
                {x.title && <span className="tile-name">{x.title}</span>}
              </>;
              return x.href ? <Link key={i} className="tile" href={x.href}>{inner}</Link> : <div key={i} className="tile">{inner}</div>;
            })}
          </div>
        </div></section>
      );
    }
    default:
      return null;
  }
}
