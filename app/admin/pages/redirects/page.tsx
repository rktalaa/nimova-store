import { requireAdmin } from "@/lib/admin-auth";
import { listRedirects } from "@/lib/redirects";
import { deleteRedirectAction } from "../../redirect-actions";
import { PagesNav } from "../pages-nav";
import { RedirectForm } from "./redirect-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Redirects" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });

export default async function Redirects() {
  await requireAdmin("cms");
  const rows = await listRedirects();
  return (
    <div className="wrap">
      <div className="row"><h1>Pages</h1></div>
      <PagesNav active="redirects" />
      <p className="date" style={{ marginTop: 0 }}>Old addresses that now live somewhere else, such as pages from the Shopify store or a renamed page. Shoppers and search engines going to the old address are sent on for good (a permanent redirect). A redirect only works when the old address has no page of its own.</p>
      <RedirectForm />
      <div className="panel tbl" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Old address</th><th>Goes to</th><th>Added</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.fromPath}>
                <td><b>{r.fromPath}</b>{r.note && <span className="date">{r.note}</span>}</td>
                <td style={{ wordBreak: "break-all" }}>{r.toPath}</td>
                <td>{day(r.createdAt)}<span className="date">{r.createdBy ?? ""}</span></td>
                <td className="num"><form action={deleteRedirectAction}><input type="hidden" name="from" value={r.fromPath} /><button className="link" style={{ color: "#b42318" }}>Delete</button></form></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="date">No redirects yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
