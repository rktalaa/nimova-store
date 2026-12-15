"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { cleanHtml } from "@/lib/html";
import { copyToMedia } from "@/lib/media";
import { logActivity } from "@/lib/activity";

const handle = z.string().trim().min(1).max(200).regex(/^[a-z0-9][a-z0-9-]*$/);
const Payload = z.object({
  posts: z.array(z.object({
    handle, title: z.string().trim().min(1).max(300), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    summary: z.string().max(2000).default(""), image: z.string().max(1000).default(""), body: z.string().max(300_000),
  })).max(200).default([]),
  pages: z.array(z.object({ handle, title: z.string().trim().min(1).max(300), body: z.string().max(300_000) })).max(100).default([]),
  policies: z.array(z.object({ handle, title: z.string().trim().min(1).max(300), body: z.string().max(300_000) })).max(20).default([]),
});

const SHOPIFY_FILE = /^https:\/\/cdn\.shopify\.com\/s\/files\/[^"'\s?]+/;

/** Pictures still on Shopify's servers are copied into this store, so they keep working after Shopify closes. */
async function localPictures(html: string, name: string) {
  const srcs = [...new Set([...html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]).filter((u) => SHOPIFY_FILE.test(u)))];
  for (const [i, src] of srcs.entries()) {
    const local = await copyToMedia(`${src.split("?")[0]}?width=1400`, `${name}-${i + 1}`);
    if (local) html = html.split(`src="${src}"`).join(`src="${local}"`);
  }
  return html;
}

export async function importShopifyContent(json: string): Promise<{ ok: boolean; message: string }> {
  const me = await requireAdmin("cms");
  let data: z.infer<typeof Payload>;
  try {
    data = Payload.parse(JSON.parse(json));
  } catch {
    return { ok: false, message: "That content could not be read. Open the import again from Shopify." };
  }
  const d = db();
  for (const p of data.posts) {
    const body = await localPictures(cleanHtml(p.body), p.handle);
    const cover = SHOPIFY_FILE.test(p.image) ? await copyToMedia(`${p.image.split("?")[0]}?width=1600`, p.handle) : null;
    const set = {
      title: p.title, bodyHtml: body, publishedAt: new Date(`${p.date}T08:00:00Z`),
      ...(p.summary.trim() ? { summary: p.summary.trim() } : {}), ...(cover ? { coverUrl: cover } : {}),
    };
    await d.insert(t.posts).values({ blog: "news", handle: p.handle, ...set })
      .onConflictDoUpdate({ target: [t.posts.blog, t.posts.handle], set });
  }
  const pages = [...data.pages.map((p) => ({ ...p, key: p.handle })), ...data.policies.map((p) => ({ ...p, key: `policy-${p.handle}` }))];
  for (const p of pages) {
    const body = await localPictures(cleanHtml(p.body), p.key);
    await d.insert(t.pages).values({ handle: p.key, title: p.title, bodyHtml: body })
      .onConflictDoUpdate({ target: t.pages.handle, set: { title: p.title, bodyHtml: body } });
  }
  await logActivity(me, { area: "pages", action: "imported", entity: "Shopify content",
    summary: `Imported from Shopify: ${data.posts.length} journal posts, ${data.pages.length} pages, ${data.policies.length} policies`,
    after: { posts: data.posts.map((p) => p.handle), pages: data.pages.map((p) => p.handle), policies: data.policies.map((p) => p.handle) } });
  revalidatePath("/", "layout");
  return { ok: true, message: `Imported ${data.posts.length} journal posts, ${data.pages.length} pages and ${data.policies.length} policies.` };
}
