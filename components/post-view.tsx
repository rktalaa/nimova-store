import Link from "next/link";
import { PostDate } from "@/components/post-date";
import { ProductCard } from "@/components/product-card";
import { tagSlug, type Post } from "@/lib/blog";
import { tidyHtml } from "@/lib/html";
import { optimized } from "@/lib/img";
import type { Country, ProductView } from "@/lib/store";

/** A journal post as shoppers see it: byline, tags, text, products to shop and posts to read next.
 * Used by the shop's post page and by the admin's preview of a draft. */
export function PostView({ post, country, shop, related, preview }: { post: Post; country: Country; shop: ProductView[]; related: Post[]; preview?: boolean }) {
  const blog = post.blog;
  return (
    <article className="post">
      <Link href={`/blogs/${blog}`} className="date">← The Blogs</Link>
      <h1 style={{ marginTop: 16 }}>{post.title}</h1>
      <p className="date">
        {post.publishedAt ? <PostDate d={post.publishedAt} /> : preview ? "Draft" : null}
        {post.author ? <>{post.publishedAt || preview ? " · " : ""}By {post.author}</> : null}
      </p>
      {(post.tags ?? []).length > 0 && (
        <p className="post-tags">{post.tags.map((tag) => <Link key={tag} href={`/blogs/${blog}/tagged/${tagSlug(tag)}`}>{tag}</Link>)}</p>
      )}
      {post.coverUrl && <img className="cov" {...optimized(post.coverUrl, "(max-width: 900px) 100vw, 860px")} alt="" fetchPriority="high" />}
      {/* Post bodies are written by the Nimova team in the admin, so they are trusted HTML. */}
      {post.bodyHtml
        ? <div className="post-body" dangerouslySetInnerHTML={{ __html: tidyHtml(post.bodyHtml) }} />
        : post.summary && <p>{post.summary}</p>}
      {shop.length > 0 && (
        <div className="shop-post">
          <h2>Shop the post</h2>
          <div className="shop-post-grid">
            {shop.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} />)}
          </div>
        </div>
      )}
      {related.length > 0 && (
        <div className="related">
          <h2>Read next</h2>
          <div className="related-grid">
            {related.map((p) => (
              <Link className="card" key={p.id} href={`/blogs/${blog}/${p.handle}`}>
                <div className="ph" style={{ aspectRatio: "16/10" }}>{p.coverUrl && <img {...optimized(p.coverUrl, "(max-width: 700px) 100vw, 300px")} alt="" loading="lazy" />}</div>
                <h3>{p.title}</h3>
                <span className="date"><PostDate d={p.publishedAt} /></span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

/** The journal list: tag filters, then a card for each post. */
export function PostList({ blog, posts, tags, active, heading }: { blog: string; posts: Post[]; tags: { slug: string; tag: string }[]; active?: string; heading: string }) {
  return (
    <section className="band"><div className="wrap">
      <h1>{heading}</h1>
      {tags.length > 0 && (
        <nav className="chips" aria-label="Topics">
          <Link href={`/blogs/${blog}`} className={active ? undefined : "on"}>All</Link>
          {tags.map((x) => <Link key={x.slug} href={`/blogs/${blog}/tagged/${x.slug}`} className={active === x.slug ? "on" : undefined}>{x.tag}</Link>)}
        </nav>
      )}
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,300px),1fr))" }}>
        {posts.map((p) => (
          <Link className="card" key={p.id} href={`/blogs/${blog}/${p.handle}`}>
            <div className="ph" style={{ aspectRatio: "16/10" }}>{p.coverUrl && <img {...optimized(p.coverUrl, "(max-width: 700px) 100vw, 400px")} alt="" loading="lazy" />}</div>
            <h3 style={{ fontSize: 20, fontFamily: "var(--font-head)" }}>{p.title}</h3>
            <span className="date"><PostDate d={p.publishedAt} />{p.author ? ` · ${p.author}` : ""}</span>
            <p style={{ margin: "6px 0 0", color: "var(--mute)", fontSize: 15 }}>{p.summary}</p>
          </Link>
        ))}
      </div>
    </div></section>
  );
}
