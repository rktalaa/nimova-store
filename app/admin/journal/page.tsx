import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOG, journalPosts } from "@/lib/admin-journal";
import { PagesNav } from "../pages/pages-nav";

export const metadata = { title: "Blogs" };
export const dynamic = "force-dynamic";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });

export default async function Journal({ searchParams }: { searchParams: Promise<{ show?: string; deleted?: string }> }) {
  await requireAdmin("cms");
  const sp = await searchParams;
  const all = await journalPosts();
  const now = new Date();
  const live = (p: (typeof all)[number]) => !!p.publishedAt && p.publishedAt <= now;
  const shown = all.filter((p) => (sp.show === "live" ? live(p) : sp.show === "draft" ? !live(p) : true));
  const chip = (key: string, label: string, n: number) => (
    <Link href={key ? `/admin/journal?show=${key}` : "/admin/journal"} className={(sp.show ?? "") === key ? "on" : ""}>{label} <i>{n}</i></Link>
  );
  return (
    <div className="wrap">
      <div className="row"><h1>Pages</h1><Link className="btn" href="/admin/journal/new">New post</Link></div>
      <PagesNav active="blogs" />
      {sp.deleted && <p className="off" role="status">Post deleted.</p>}
      <div className="chips">
        {chip("", "All", all.length)}{chip("live", "Live", all.filter(live).length)}{chip("draft", "Drafts and scheduled", all.filter((p) => !live(p)).length)}
      </div>
      <div className="panel tbl" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th style={{ width: 96 }}></th><th>Post</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/admin/journal/${p.id}`} className="jr-thumb">{p.coverUrl ? <img src={p.coverUrl} alt="" loading="lazy" /> : <span>No cover</span>}</Link></td>
                <td><Link href={`/admin/journal/${p.id}`}><b>{p.title}</b></Link><span className="date">/blogs/{BLOG}/{p.handle}{p.author ? ` · ${p.author}` : ""}</span></td>
                <td>{live(p) ? <span className="st delivered">Live · {day(p.publishedAt!)}</span> : p.publishedAt ? <span className="st confirmed">Scheduled · {day(p.publishedAt)}</span> : <span className="st">Draft</span>}</td>
                <td className="num"><Link href={`/admin/journal/${p.id}`}>Edit</Link>{live(p) && <> · <a href={`https://www.nimovababy.com/blogs/${BLOG}/${p.handle}`} target="_blank" rel="noopener">View</a></>}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={4} className="date">No posts here yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
