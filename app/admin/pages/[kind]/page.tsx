import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { allPages, kindOf, publicPath, shopifyLeftovers } from "@/lib/admin-pages";
import { PagesNav } from "../pages-nav";
import { pageListAction } from "../../page-actions";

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
        : "FAQs, About us, Contact and other pages at /pages/… on the store. Pages ticked “In footer” show in the footer in this order (unless the Theme page has its own footer columns). Drafts stay off the store until published."}</p>
      <div className="panel tbl" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Page</th>{kind === "site" && <><th>Status</th><th>In footer</th></>}<th>Last saved</th><th></th></tr></thead>
          <tbody>
            {rows.map((p, i) => {
              const Op = ({ op, label, title }: { op: string; label: string; title: string }) => (
                <form action={pageListAction} style={{ display: "inline" }}><input type="hidden" name="handle" value={p.handle} /><input type="hidden" name="op" value={op} /><button className="link" title={title}>{label}</button></form>
              );
              return (
                <tr key={p.handle} style={p.published ? undefined : { opacity: 0.75 }}>
                  <td>
                    <Link href={`/admin/pages/edit/${p.handle}`}><b>{p.title}</b></Link>
                    <span className="date">{publicPath(p.handle)}</span>
                    {shopifyLeftovers(p.bodyHtml) && <span className="st cancelled" style={{ marginLeft: 8 }}>Still has Shopify text</span>}
                  </td>
                  {kind === "site" && <>
                    <td>{p.published ? <span className="st delivered">Published</span> : <span className="st">Draft</span>}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <Op op="footer" label={p.showInFooter ? "Yes · hide" : "No · show"} title={p.showInFooter ? "Take it out of the footer" : "Put it in the footer"} />
                      {" "}{i > 0 && <Op op="up" label="↑" title="Earlier in the footer" />}{" "}{i < rows.length - 1 && <Op op="down" label="↓" title="Later in the footer" />}
                    </td>
                  </>}
                  <td>{p.updatedAt ? day(p.updatedAt) : <span className="date">Copied from Shopify</span>}</td>
                  <td className="num"><Link href={`/admin/pages/edit/${p.handle}`}>Edit</Link> · {p.published
                    ? <a href={`${site}${publicPath(p.handle)}`} target="_blank" rel="noopener">View</a>
                    : <a href={`/admin/pages/edit/${p.handle}/preview`} target="_blank" rel="noopener">Preview</a>}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={5} className="date">No pages here yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
