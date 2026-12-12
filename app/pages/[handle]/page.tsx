import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";

type Props = { params: Promise<{ handle: string }> };

async function load(handle: string) {
  const [page] = await db().select().from(t.pages).where(eq(t.pages.handle, handle));
  return page;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).handle);
  return p ? { title: p.title } : {};
}

export default async function ContentPage({ params }: Props) {
  const page = await load((await params).handle);
  if (!page) notFound();
  return (
    <div className="wrap"><article className="post">
      <h1>{page.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
    </article></div>
  );
}
