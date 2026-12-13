import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";

export const BLOG = "news";

export async function journalPosts() {
  return db().select({ id: t.posts.id, handle: t.posts.handle, title: t.posts.title, author: t.posts.author, coverUrl: t.posts.coverUrl, publishedAt: t.posts.publishedAt })
    .from(t.posts).where(eq(t.posts.blog, BLOG)).orderBy(desc(t.posts.publishedAt), desc(t.posts.id));
}

export async function journalPost(id: number) {
  const [p] = await db().select().from(t.posts).where(eq(t.posts.id, id));
  return p && p.blog === BLOG ? p : undefined;
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
