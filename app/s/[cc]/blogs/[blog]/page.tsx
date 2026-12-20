import type { Metadata } from "next";
import { PostList } from "@/components/post-view";
import { livePosts, tagCounts } from "@/lib/blog";
import { missing } from "@/lib/redirects";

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
  const posts = await livePosts(blog);
  if (!posts.length) return missing(`/blogs/${blog}`);
  return <PostList blog={blog} posts={posts} tags={tagCounts(posts)} heading="The Blogs" />;
}
