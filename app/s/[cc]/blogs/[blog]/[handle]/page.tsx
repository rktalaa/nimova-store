import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { PostView } from "@/components/post-view";
import { relatedPosts } from "@/lib/blog";
import { countryFor, listProducts } from "@/lib/store";
import { missing } from "@/lib/redirects";
import { plainSummary } from "@/lib/seo";

type Props = { params: Promise<{ cc: string; blog: string; handle: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }

/** A post that is live: published, with a date that has come. A post with a later date shows from that time on
 * (the page is rebuilt at least every 5 minutes). */
async function load(blog: string, handle: string) {
  const [post] = await db().select().from(t.posts).where(and(eq(t.posts.blog, blog), eq(t.posts.handle, handle)));
  return post && post.publishedAt && post.publishedAt <= new Date() ? post : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { blog, handle } = await params;
  const p = await load(blog, handle);
  if (!p) return {};
  const title = p.seoTitle || p.title;
  const description = p.seoDescription || p.summary || plainSummary(p.bodyHtml);
  return {
    title, description,
    alternates: { canonical: `/blogs/${blog}/${handle}` },
    openGraph: { type: "article", title, description, ...(p.coverUrl ? { images: [p.coverUrl] } : {}), ...(p.publishedAt ? { publishedTime: p.publishedAt.toISOString() } : {}), ...(p.author ? { authors: [p.author] } : {}), ...(p.tags?.length ? { tags: p.tags } : {}) },
  };
}

export default async function Post({ params }: Props) {
  const { cc, blog, handle } = await params;
  const post = await load(blog, handle);
  if (!post) return missing(`/blogs/${blog}/${handle}`);
  const country = await countryFor(cc);
  const [shop, related] = await Promise.all([listProducts(country).then((all) => all.slice(2, 4)), relatedPosts(post)]);
  return <div className="wrap"><PostView post={post} country={country} shop={shop} related={related} /></div>;
}
