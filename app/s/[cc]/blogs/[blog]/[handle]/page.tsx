import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { PostDate } from "@/components/post-date";
import { ProductCard } from "@/components/product-card";
import { countryFor, listProducts } from "@/lib/store";
import { optimized } from "@/lib/img";
import { plainSummary } from "@/lib/seo";
import { tidyHtml } from "@/lib/html";

type Props = { params: Promise<{ cc: string; blog: string; handle: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }


async function load(blog: string, handle: string) {
  const [post] = await db().select().from(t.posts).where(and(eq(t.posts.blog, blog), eq(t.posts.handle, handle)));
  return post;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { blog, handle } = await params;
  const p = await load(blog, handle);
  if (!p) return {};
  const description = p.summary || plainSummary(p.bodyHtml);
  return {
    title: p.title, description,
    alternates: { canonical: `/blogs/${blog}/${handle}` },
    openGraph: { type: "article", title: p.title, description, ...(p.coverUrl ? { images: [p.coverUrl] } : {}), ...(p.publishedAt ? { publishedTime: p.publishedAt.toISOString() } : {}) },
  };
}

export default async function Post({ params }: Props) {
  const { cc, blog, handle } = await params;
  const post = await load(blog, handle);
  if (!post || !post.publishedAt || post.publishedAt > new Date()) notFound();
  const country = await countryFor(cc);
  const shop = (await listProducts(country)).slice(2, 4);
  return (
    <div className="wrap">
      <article className="post">
        <Link href={`/blogs/${blog}`} className="date">← The Blogs</Link>
        <h1 style={{ marginTop: 16 }}>{post.title}</h1>
        <p className="date"><PostDate d={post.publishedAt} />{post.author ? ` · ${post.author}` : ""}</p>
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
      </article>
    </div>
  );
}
