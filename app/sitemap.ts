import type { MetadataRoute } from "next";
import { and, eq, isNotNull, lte } from "drizzle-orm";
import { db, t } from "@/db";
import { siteUrl } from "@/lib/site";

/** Every public page, for search engines. Rebuilt at most once an hour. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const read = () => Promise.all([
    db().select({ handle: t.products.handle }).from(t.products).where(eq(t.products.status, "active")),
    db().select({ blog: t.posts.blog, handle: t.posts.handle, at: t.posts.publishedAt }).from(t.posts).where(and(isNotNull(t.posts.publishedAt), lte(t.posts.publishedAt, now))),
    db().select({ handle: t.pages.handle, at: t.pages.updatedAt }).from(t.pages).where(eq(t.pages.published, true)), // drafts left out
  ]);
  // Without the database (a build with no connection), list the main pages; the next rebuild adds the rest.
  const [products, posts, pages] = await Promise.resolve().then(read).catch(() => [[], [], []] as unknown as Awaited<ReturnType<typeof read>>);
  const blogs = [...new Set(posts.map((p) => p.blog))];
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/collections/all`, changeFrequency: "daily", priority: 0.9 },
    ...products.map((p) => ({ url: `${base}/products/${p.handle}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...blogs.map((b) => ({ url: `${base}/blogs/${b}`, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...posts.map((p) => ({ url: `${base}/blogs/${p.blog}/${p.handle}`, lastModified: p.at ?? undefined, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...pages.map((p) => ({
      url: p.handle.startsWith("policy-") ? `${base}/policies/${p.handle.slice(7)}` : `${base}/pages/${p.handle}`,
      lastModified: p.at ?? undefined, changeFrequency: "monthly" as const, priority: 0.3,
    })),
  ];
}
