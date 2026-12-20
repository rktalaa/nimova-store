"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOG, journalPost, slugify } from "@/lib/admin-journal";
import { cleanHtml } from "@/lib/html";
import { parseTags, tagSlug } from "@/lib/blog";
import { okImageUrl } from "@/lib/upload";
import { logActivity } from "@/lib/activity";

const Post = z.object({
  id: z.coerce.number().int().min(0),
  title: z.string().trim().min(1, "Give the post a title.").max(200),
  handle: z.string().trim().max(90),
  author: z.string().trim().max(80),
  summary: z.string().trim().max(500),
  coverUrl: z.string().trim().max(1000),
  bodyHtml: z.string().max(500_000, "The post is too long to save in one go."),
  published: z.enum(["on", ""]).catch(""),
  date: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a valid date."),
  tags: z.string().max(600),
  seoTitle: z.string().trim().max(120, "Keep the search title under 120 characters."),
  seoDescription: z.string().trim().max(320, "Keep the search description under 320 characters."),
});

export async function savePostAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("cms");
  const r = Post.safeParse(Object.fromEntries(["id", "title", "handle", "author", "summary", "coverUrl", "bodyHtml", "published", "date", "tags", "seoTitle", "seoDescription"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!r.success) return r.error.issues[0]?.message ?? "Check the form and try again.";
  const v = r.data;
  const handle = slugify(v.handle || v.title);
  if (!handle) return "The web address needs at least one letter or number.";
  if (v.coverUrl && !okImageUrl(v.coverUrl)) return "The cover picture must be a link starting with https:// or /.";
  const d = db();
  const clash = await d.select({ id: t.posts.id }).from(t.posts).where(and(eq(t.posts.blog, BLOG), eq(t.posts.handle, handle), ne(t.posts.id, v.id)));
  if (clash.length) return "Another post already uses this web address. Change it under Web address.";
  const old = v.id ? await journalPost(v.id) : undefined;
  if (v.id && !old) return "This post was deleted.";
  const publishedAt = v.published === "on" ? new Date(`${v.date || new Date().toISOString().slice(0, 10)}T08:00:00Z`) : null;
  // cleanHtml keeps only plain article formatting and drops the empty lines pasted text brings (lib/html.ts).
  const values = { blog: BLOG, handle, title: v.title, author: v.author || null, summary: v.summary || null, coverUrl: v.coverUrl || null, bodyHtml: cleanHtml(v.bodyHtml) || null, publishedAt,
    tags: parseTags(v.tags), seoTitle: v.seoTitle || null, seoDescription: v.seoDescription || null };
  let id = v.id;
  if (old) await d.update(t.posts).set(values).where(eq(t.posts.id, v.id));
  else id = (await d.insert(t.posts).values(values).returning({ id: t.posts.id }))[0].id;
  const keep = (x: Partial<typeof values>) => ({ title: x.title, handle: x.handle, author: x.author, summary: x.summary, coverUrl: x.coverUrl, published: x.publishedAt ?? null,
    tags: (x.tags ?? []).join(", "), seoTitle: x.seoTitle ?? null, seoDescription: x.seoDescription ?? null, body: x.bodyHtml });
  await logActivity(me, { area: "journal", action: old ? "edited" : "added", entity: `Post ${handle}`, summary: `${old ? "Edited" : "Added"} journal post ${v.title}`,
    before: old ? keep(old) : undefined, after: keep(values) });
  revalidatePath(`/blogs/${BLOG}`);
  revalidatePath(`/blogs/${BLOG}/${handle}`);
  for (const tag of new Set([...values.tags, ...(old?.tags ?? [])])) revalidatePath(`/blogs/${BLOG}/tagged/${tagSlug(tag)}`);
  if (old && old.handle !== handle) revalidatePath(`/blogs/${BLOG}/${old.handle}`);
  revalidatePath("/", "layout");
  redirect(`/admin/journal/${id}?saved=1`);
}

export async function deletePostAction(form: FormData) {
  const me = await requireAdmin("cms");
  const p = await journalPost(Number(form.get("id")) || 0);
  if (p) {
    await db().delete(t.posts).where(eq(t.posts.id, p.id));
    await logActivity(me, { area: "journal", action: "deleted", entity: `Post ${p.handle}`, summary: `Deleted journal post ${p.title}`, before: { title: p.title, body: p.bodyHtml } });
    revalidatePath(`/blogs/${BLOG}`);
    revalidatePath(`/blogs/${BLOG}/${p.handle}`);
    revalidatePath("/", "layout");
  }
  redirect("/admin/journal?deleted=1");
}
