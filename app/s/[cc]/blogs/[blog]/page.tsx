import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, desc, eq, lte } from "drizzle-orm";
import { db, t } from "@/db";
import { PostDate } from "@/components/post-date";
import { optimized } from "@/lib/img";

export async function generateMetadata({ params }: { params: Promise<{ blog: string }> }): Promise<Metadata> {
  const { blog } = await params;
  return {
    title: "The nimova Journal",
    description: "Weaning tips, first-foods ideas and feeding guides from nimova, for parents of babies and toddlers.",
    alternates: { canonical: `/blogs/${blog}` },
  };
}

export const revalidate = 300;
export function generateStaticParams() { return []; }


export default async function BlogList({ params }: { params: Promise<{ blog: string }> }) {
  const { blog } = await params;
  const posts = await db().select().from(t.posts).where(and(eq(t.posts.blog, blog), lte(t.posts.publishedAt, new Date()))).orderBy(desc(t.posts.publishedAt));
  if (!posts.length) notFound();
  return (
    <section className="band"><div className="wrap">
      <h1>The Blogs</h1>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,300px),1fr))" }}>
        {posts.map((p) => (
          <Link className="card" key={p.id} href={`/blogs/${blog}/${p.handle}`}>
            <div className="ph" style={{ aspectRatio: "16/10" }}>{p.coverUrl && <img {...optimized(p.coverUrl, "(max-width: 700px) 100vw, 400px")} alt="" loading="lazy" />}</div>
            <h3 style={{ fontSize: 20, fontFamily: "var(--font-head)" }}>{p.title}</h3>
            <span className="date"><PostDate d={p.publishedAt} /></span>
            <p style={{ margin: "6px 0 0", color: "var(--mute)", fontSize: 15 }}>{p.summary}</p>
          </Link>
        ))}
      </div>
    </div></section>
  );
}
