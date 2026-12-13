import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { allPages, kindOf, publicPath, shopifyLeftovers } from "@/lib/admin-pages";
import { PagesNav } from "../pages-nav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pages" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });

export default async function PageList({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ deleted?: string }> }) {
  await requireAdmin("cms");
  const [{ kind }, sp] = await Promise.all([params, searchParams]);
  if (kind !== "policies" && kind !== "site") notFound();
  const site = process.env.STORE_URL || "https://www.nimovababy.com";
  const rows = (await allPages()).filter((p) => kindOf(p.handle) === kind);
  return (
    <div className="wrap">
      <div className="row">
        <h1>Pages</h1>
        {kind === "site" && <Link className="btn" href="/admin/pages/edit/new">New page</Link>}
      </div>
      <PagesNav active={kind} />
      {sp.deleted && <p className="off" role="status">Page deleted.</p>}
      <p className="date" style={{ marginTop: 0 }}>{kind === "policies"
        ? "Privacy, terms, shipping and returns. The store footer links to these, and each shows the date it was last saved."
        : "FAQs, About us, Contact and other pages at /pages/… on the store."}</p>
      <div className="panel tbl" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Page</th><th>Last saved</th><th></th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.handle}>
                <td>
                  <Link href={`/admin/pages/edit/${p.handle}`}><b>{p.title}</b></Link>
                  <span className="date">{publicPath(p.handle)}</span>
                  {shopifyLeftovers(p.bodyHtml) && <span className="st cancelled" style={{ marginLeft: 8 }}>Still has Shopify text</span>}
                </td>
                <td>{p.updatedAt ? day(p.updatedAt) : <span className="date">Copied from Shopify</span>}</td>
                <td className="num"><Link href={`/admin/pages/edit/${p.handle}`}>Edit</Link> · <a href={`${site}${publicPath(p.handle)}`} target="_blank" rel="noopener">View</a></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={3} className="date">No pages here yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
