import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOG, journalPost } from "@/lib/admin-journal";
import { tidyHtml } from "@/lib/html";
import { PostEditor } from "./post-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit post" };

export default async function EditPost({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("cms");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const isNew = id === "new";
  const p = isNew ? undefined : await journalPost(Number(id) || 0);
  if (!isNew && !p) notFound();
  const site = process.env.STORE_URL || "https://www.nimovababy.com";
  return (
    <div className="wrap jr">
      <p className="jr-back"><Link href="/admin/journal">← Blogs</Link></p>
      <PostEditor
        saved={!!sp.saved}
        site={site}
        blog={BLOG}
        post={{
          id: p?.id ?? 0, title: p?.title ?? "", handle: p?.handle ?? "", author: p?.author ?? "", summary: p?.summary ?? "",
          coverUrl: p?.coverUrl ?? "", bodyHtml: tidyHtml(p?.bodyHtml ?? ""),
          published: !!p?.publishedAt, date: (p?.publishedAt ?? new Date()).toISOString().slice(0, 10),
          tags: (p?.tags ?? []).join(", "), seoTitle: p?.seoTitle ?? "", seoDescription: p?.seoDescription ?? "",
        }}
      />
    </div>
  );
}
