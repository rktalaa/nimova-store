import { and, desc, eq, lte } from "drizzle-orm";
import { db, t } from "@/db";

export type Post = typeof t.posts.$inferSelect;

/** A tag's web address part, e.g. "First foods" -> "first-foods". */
export const tagSlug = (tag: string) => tag.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** Tags typed in the editor ("weaning, First foods"), tidied: trimmed, no repeats, at most 8. */
export function parseTags(raw: string): string[] {
  const out: string[] = [];
  for (const x of raw.split(",")) {
    const tag = x.trim().replace(/\s+/g, " ").slice(0, 40);
    if (tag && tagSlug(tag) && !out.some((o) => tagSlug(o) === tagSlug(tag))) out.push(tag);
  }
  return out.slice(0, 8);
}

/** Posts that are live now (published, with a date that has come), newest first. */
export async function livePosts(blog: string) {
  return db().select().from(t.posts).where(and(eq(t.posts.blog, blog), lte(t.posts.publishedAt, new Date()))).orderBy(desc(t.posts.publishedAt));
}

/** Up to three posts to read next: ones sharing a tag with this post first, then the latest. */
export async function relatedPosts(post: Post, n = 3) {
  const all = (await livePosts(post.blog)).filter((p) => p.id !== post.id);
  const mine = new Set((post.tags ?? []).map(tagSlug));
  const same = all.filter((p) => (p.tags ?? []).some((x) => mine.has(tagSlug(x))));
  return [...same, ...all.filter((p) => !same.includes(p))].slice(0, n);
}

/** Every tag used by live posts, with how many posts have it, most used first. */
export function tagCounts(posts: Post[]) {
  const m = new Map<string, { tag: string; n: number }>();
  for (const p of posts) for (const tag of p.tags ?? []) {
    const k = tagSlug(tag);
    m.set(k, { tag: m.get(k)?.tag ?? tag, n: (m.get(k)?.n ?? 0) + 1 });
  }
  return [...m.entries()].map(([slug, v]) => ({ slug, ...v })).sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag));
}
