import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { PostDate } from "@/components/post-date";
import { ProductCard } from "@/components/product-card";
import { currentCountry, listProducts } from "@/lib/store";

type Props = { params: Promise<{ blog: string; handle: string }> };

async function load(blog: string, handle: string) {
  const [post] = await db().select().from(t.posts).where(and(eq(t.posts.blog, blog), eq(t.posts.handle, handle)));
  return post;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { blog, handle } = await params;
  const p = await load(blog, handle);
  return p ? { title: p.title, description: p.summary ?? undefined } : {};
}

export default async function Post({ params }: Props) {
  const { blog, handle } = await params;
  const post = await load(blog, handle);
  if (!post) notFound();
  const country = await currentCountry();
  const shop = (await listProducts(country)).slice(2, 4);
  return (
    <div className="wrap">
      <article className="post">
        <Link href={`/blogs/${blog}`} className="date">← The Blogs</Link>
        <h1 style={{ marginTop: 16 }}>{post.title}</h1>
        <p className="date"><PostDate d={post.publishedAt} />{post.author ? ` · ${post.author}` : ""}</p>
        {post.coverUrl && <img className="cov" src={post.coverUrl} alt="" />}
        {post.summary && <p style={{ fontSize: 19 }}>{post.summary}</p>}
        {/* Post bodies are written by the Nimova team in Atlas, so they are trusted HTML. */}
        {post.bodyHtml
          ? <div dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />
          : <p className="off">The full article moves over from Shopify in the content import.</p>}
        {shop.length > 0 && (
          <div className="ship" style={{ marginTop: 32 }}>
            <b>Shop the post</b>
            <div className="grid" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
              {shop.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} />)}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
