import type { Metadata } from "next";
import { PostList } from "@/components/post-view";
import { livePosts, tagCounts, tagSlug } from "@/lib/blog";
import { missing } from "@/lib/redirects";

// Posts with one tag, at Shopify's address for it: /blogs/news/tagged/<tag>.
type Props = { params: Promise<{ blog: string; tag: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }

async function load(blog: string, slug: string) {
  const all = await livePosts(blog);
  const tags = tagCounts(all);
  const tag = tags.find((x) => x.slug === slug);
  return { posts: tag ? all.filter((p) => (p.tags ?? []).some((x) => tagSlug(x) === slug)) : [], tags, tag };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { blog, tag } = await params;
  const r = await load(blog, tag);
  return r.tag ? { title: `${r.tag.tag} | The nimova Journal`, description: `Posts about ${r.tag.tag.toLowerCase()} from the nimova Journal.`, alternates: { canonical: `/blogs/${blog}/tagged/${tag}` } } : {};
}

export default async function TagList({ params }: Props) {
  const { blog, tag } = await params;
  const r = await load(blog, tag);
  if (!r.tag || !r.posts.length) return missing(`/blogs/${blog}/tagged/${tag}`);
  return <PostList blog={blog} posts={r.posts} tags={r.tags} active={tag} heading={r.tag.tag} />;
}
