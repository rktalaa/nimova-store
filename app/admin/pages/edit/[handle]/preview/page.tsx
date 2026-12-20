import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { onePage, publicPath } from "@/lib/admin-pages";
import { tidyHtml } from "@/lib/html";
import { fillLive } from "@/lib/live-blocks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Page preview" };

/** A saved page as shoppers will see it, drafts included. Only signed-in admins can open it. */
export default async function PagePreview({ params }: { params: Promise<{ handle: string }> }) {
  await requireAdmin("cms");
  const p = await onePage((await params).handle);
  if (!p) notFound();
  return (
    <div className="wrap">
      <p className="preview-bar">Preview of {publicPath(p.handle)}: {p.published ? "published, so it's on the store." : "a draft, hidden from the store and the footer until someone publishes it."} Only signed-in admins can open this page. <Link href={`/admin/pages/edit/${p.handle}`}>Back to the editor</Link></p>
      <div className="home-prev" style={{ padding: "0 clamp(16px,4vw,40px)" }}><article className="post">
        <h1>{p.title}</h1>
        <div className="post-body" dangerouslySetInnerHTML={{ __html: await fillLive(tidyHtml(p.bodyHtml)) }} />
      </article></div>
    </div>
  );
}
