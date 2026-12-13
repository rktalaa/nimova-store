import Link from "next/link";
import { and, desc, eq, lte } from "drizzle-orm";
import { db, t } from "@/db";
import { listProducts, type Country } from "@/lib/store";
import { ProductCard } from "./product-card";
import { PostDate } from "./post-date";

type Block = { id: number; type: string; data: Record<string, unknown> };
const s = (v: unknown) => (typeof v === "string" ? v : "");
/** The block's picture, swapped for its phone picture on small screens when one is uploaded. */
function Pic({ d, lazy }: { d: Record<string, unknown>; lazy?: boolean }) {
  const img = <img src={s(d.image) || s(d.mobileImage)} alt="" loading={lazy ? "lazy" : undefined} />;
  if (!s(d.mobileImage)) return img;
  return <picture><source media="(max-width: 760px)" srcSet={s(d.mobileImage)} />{img}</picture>;
}
const SOON_COLOURS = ["#e8f0c4", "#f5e3d7", "#dcefdc", "#fbe7c9", "#e4ecf3", "#efe3f0"];

/** Draws the blocks that make up the home page. Each type matches a form in the Atlas Store section. */
export async function Blocks({ blocks, country }: { blocks: Block[]; country: Country }) {
  return <>{blocks.map((b) => <BlockView key={b.id} b={b} country={country} />)}</>;
}

async function BlockView({ b, country }: { b: Block; country: Country }) {
  const d = b.data;
  switch (b.type) {
    case "hero":
      return (
        <div className={s(d.mobileImage) ? "hero has-m" : "hero"}>
          <Pic d={d} />
          <div className="txt"><div className="wrap">
            <h1>{s(d.title)}</h1><p>{s(d.text)}</p>
            {s(d.ctaHref) && <Link className="btn mint" href={s(d.ctaHref)}>{s(d.ctaLabel)}</Link>}
          </div></div>
        </div>
      );
    case "products": {
      const list = await listProducts(country, Array.isArray(d.handles) ? (d.handles as string[]) : undefined);
      return (
        <section className="band"><div className="wrap">
          <div className="row"><h2>{s(d.title)}</h2><Link href="/collections/all">View all</Link></div>
          <div className="rail">{list.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} />)}</div>
        </div></section>
      );
    }
    case "banner":
      return (
        <div className={`split ${s(d.tone)} ${d.flip ? "flip" : ""}`}>
          <Pic d={d} lazy />
          <div className="t"><h2>{s(d.title)}</h2><p>{s(d.text)}</p>
            {s(d.ctaHref) && <Link className="btn" href={s(d.ctaHref)}>{s(d.ctaLabel)}</Link>}</div>
        </div>
      );
    case "values":
      return (
        <section className="band"><div className="wrap values">
          {(d.items as [string, string][] ?? []).map(([h, x]) => <div key={h}><h3>{h}</h3><p style={{ color: "var(--mute)", margin: 0 }}>{x}</p></div>)}
        </div></section>
      );
    case "journal": {
      const blog = s(d.blog) || "news";
      const posts = await db().select().from(t.posts).where(and(eq(t.posts.blog, blog), lte(t.posts.publishedAt, new Date()))).orderBy(desc(t.posts.publishedAt)).limit(4);
      if (!posts.length) return null;
      const [first, ...rest] = posts;
      return (
        <section className="band" style={{ background: "var(--soft)" }}><div className="wrap">
          <div className="row"><h2>{s(d.title)}</h2><Link href={`/blogs/${blog}`}>Explore full reading list</Link></div>
          <div className="journal">
            <Link className="feat" href={`/blogs/${blog}/${first.handle}`}>
              {first.coverUrl && <img src={first.coverUrl} alt="" />}
              <h3 style={{ marginTop: 14, fontSize: 26, fontWeight: 400 }}>{first.title}</h3>
              <p className="date"><PostDate d={first.publishedAt} /></p><p>{first.summary}</p>
            </Link>
            <div className="side">{rest.map((p) => (
              <Link key={p.id} href={`/blogs/${blog}/${p.handle}`}>
                {p.coverUrl && <img src={p.coverUrl} alt="" />}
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
                ? <><div className="soon-pic"><img src={x.image} alt={copy ? "" : x.title} loading="lazy" /></div><span className="soon-name">{x.title}</span></>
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
    default:
      return null;
  }
}
