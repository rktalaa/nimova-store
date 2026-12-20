import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { tidyHtml } from "@/lib/html";
import { fillLive } from "@/lib/live-blocks";
import { missing } from "@/lib/redirects";
import { plainSummary } from "@/lib/seo";

type Props = { params: Promise<{ handle: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }

/** A published store page. Drafts stay hidden until someone publishes them in the admin. */
async function load(handle: string) {
  if (handle.startsWith("policy-")) return undefined; // policies live at /policies/…
  const [page] = await db().select().from(t.pages).where(and(eq(t.pages.handle, handle), eq(t.pages.published, true)));
  return page;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const p = await load(handle);
  return p ? { title: p.seoTitle || p.title, description: p.seoDescription || plainSummary(p.bodyHtml), alternates: { canonical: `/pages/${handle}` } } : {};
}

export default async function ContentPage({ params }: Props) {
  const { handle } = await params;
  const page = await load(handle);
  if (!page) return missing(`/pages/${handle}`);
  return (
    <div className="wrap"><article className="post">
      <h1>{page.title}</h1>
      <div className="post-body" dangerouslySetInnerHTML={{ __html: await fillLive(tidyHtml(page.bodyHtml)) }} />
    </article></div>
  );
}
