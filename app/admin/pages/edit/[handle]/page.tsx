import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { canDelete, kindOf, onePage, publicPath } from "@/lib/admin-pages";
import { tidyHtml } from "@/lib/html";
import { PageEditor } from "./page-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit page" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });

export default async function EditPage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("cms");
  const [{ handle }, sp] = await Promise.all([params, searchParams]);
  const isNew = handle === "new";
  const p = isNew ? undefined : await onePage(handle);
  if (!isNew && !p) notFound();
  const kind = isNew ? "site" : kindOf(handle);
  const site = process.env.STORE_URL || "https://www.nimovababy.com";
  return (
    <div className="wrap jr">
      <p className="jr-back"><Link href={`/admin/pages/${kind}`}>← {kind === "policies" ? "Policies" : "Store pages"}</Link></p>
      <PageEditor
        saved={!!sp.saved}
        site={site}
        path={p ? publicPath(p.handle) : ""}
        deletable={!!p && canDelete(p.handle)}
        policy={kind === "policies"}
        page={{ handle: p?.handle ?? "", title: p?.title ?? "", bodyHtml: tidyHtml(p?.bodyHtml ?? ""), updated: p?.updatedAt ? day(p.updatedAt) : "",
          published: p?.published ?? true, showInFooter: p?.showInFooter ?? false, seoTitle: p?.seoTitle ?? "", seoDescription: p?.seoDescription ?? "" }}
      />
    </div>
  );
}
