import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { tidyHtml } from "@/lib/html";

// Shopify's policy addresses (/policies/refund-policy and so on) keep working.
type Props = { params: Promise<{ handle: string }> };

async function load(handle: string) {
  if (!/^[a-z0-9-]+$/.test(handle)) return undefined;
  const [page] = await db().select().from(t.pages).where(eq(t.pages.handle, `policy-${handle}`));
  return page;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).handle);
  return p ? { title: p.title } : {};
}

export default async function PolicyPage({ params }: Props) {
  const page = await load((await params).handle);
  if (!page) notFound();
  return (
    <div className="wrap"><article className="post">
      <h1>{page.title}</h1>
      {page.updatedAt && !/last updated/i.test(page.bodyHtml) && <p className="date">Last updated {page.updatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" })}</p>}
      <div className="post-body" dangerouslySetInnerHTML={{ __html: tidyHtml(page.bodyHtml) }} />
    </article></div>
  );
}
