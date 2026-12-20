import Link from "next/link";
import { notFound } from "next/navigation";
import { PostView } from "@/components/post-view";
import { requireAdmin } from "@/lib/admin-auth";
import { journalPost } from "@/lib/admin-journal";
import { relatedPosts } from "@/lib/blog";
import { countryFor, listProducts } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Post preview" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });

/** A saved post as shoppers will see it, drafts and scheduled posts included. Only signed-in admins can open it,
 * so the link can be shared with the team before the post goes live. */
export default async function PostPreview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("cms");
  const post = await journalPost(Number((await params).id) || 0);
  if (!post) notFound();
  const country = await countryFor("AE");
  const [shop, related] = await Promise.all([listProducts(country).then((all) => all.slice(2, 4)), relatedPosts(post)]);
  const state = !post.publishedAt ? "a draft, hidden from the store" : post.publishedAt > new Date() ? `scheduled: it goes live on ${day(post.publishedAt)}` : "live on the store";
  return (
    <div className="wrap">
      <p className="preview-bar">Preview: this post is {state}. Only signed-in admins can open this page. <Link href={`/admin/journal/${post.id}`}>Back to the editor</Link></p>
      <div className="home-prev" style={{ padding: "0 clamp(16px,4vw,40px)" }}><PostView post={post} country={country} shop={shop} related={related} preview /></div>
    </div>
  );
}
