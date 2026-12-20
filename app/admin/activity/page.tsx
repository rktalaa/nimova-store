import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { activityPage, changedFields } from "@/lib/activity";

export const metadata = { title: "Activity" };
export const dynamic = "force-dynamic";

type SP = { area?: string; who?: string; q?: string; page?: string };
const when = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });
const AREA: Record<string, string> = {
  home: "Home page", products: "Products", discounts: "Discounts", pages: "Pages", journal: "Journal", settings: "Settings", team: "Users",
  inventory: "Inventory", warehouses: "Warehouses", reviews: "Reviews", emails: "Emails", orders: "Orders", media: "Uploads", "sign-in": "Sign-ins", theme: "Theme",
};

function show(v: unknown): string {
  if (v == null || v === "") return "(empty)";
  if (typeof v === "string") return v.length > 300 ? `${v.slice(0, 300)}…` : v;
  const s = JSON.stringify(v);
  return s.length > 300 ? `${s.slice(0, 300)}…` : s;
}

export default async function Activity({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("users");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, more, people, areas, total } = await activityPage({ area: sp.area || undefined, who: sp.who || undefined, q: sp.q?.trim() || undefined, page });
  const link = (p: number) => `/admin/activity?${new URLSearchParams({ ...(sp.area ? { area: sp.area } : {}), ...(sp.who ? { who: sp.who } : {}), ...(sp.q ? { q: sp.q } : {}), page: String(p) })}`;
  return (
    <div className="wrap" style={{ maxWidth: 1200 }}>
      <h1>Activity</h1>
      <p className="date">Every change made in the admin, with who made it and when (Dubai time). Changes made by the store&apos;s build scripts show as system. Open a row to see what it was before and after. Only owners can see this page.</p>
      <form className="panel" method="get" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
        <label>Area<br />
          <select name="area" defaultValue={sp.area ?? ""}>
            <option value="">All areas</option>
            {areas.map((a) => <option key={a} value={a}>{AREA[a] ?? a}</option>)}
          </select>
        </label>
        <label>Person<br />
          <select name="who" defaultValue={sp.who ?? ""}>
            <option value="">Everyone</option>
            {people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>Search<br /><input name="q" defaultValue={sp.q ?? ""} placeholder="banner, product, code…" /></label>
        <button className="btn">Show</button>
        {(sp.area || sp.who || sp.q) && <Link href="/admin/activity">Clear</Link>}
      </form>
      <div className="panel">
        {rows.length === 0 ? <p style={{ margin: 0 }}>{total === 0 ? "Nothing logged yet. Changes show here from now on." : "No changes match these filters."}</p> : (
          <table>
            <thead><tr><th style={{ whiteSpace: "nowrap" }}>When</th><th>Who</th><th>Area</th><th>What changed</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const diff = r.before != null && r.after != null ? changedFields(r.before, r.after) : [];
                const detail = diff.length > 0 || r.before != null || r.after != null;
                return (
                  <tr key={r.id} id={`a${r.id}`}>
                    <td style={{ whiteSpace: "nowrap", verticalAlign: "top" }}>{when(r.at)}</td>
                    <td style={{ verticalAlign: "top" }}>{r.actorName}{r.actorEmail ? <><br /><small style={{ opacity: 0.7 }}>{r.actorEmail}</small></> : null}</td>
                    <td style={{ verticalAlign: "top" }}>{AREA[r.area] ?? r.area}</td>
                    <td style={{ verticalAlign: "top" }}>
                      {r.summary}
                      {detail && (
                        <details style={{ marginTop: 4 }}>
                          <summary style={{ cursor: "pointer", fontSize: 13 }}>{diff.length ? `${diff.length} field${diff.length === 1 ? "" : "s"} changed` : r.before != null && r.after == null ? "What it was" : "Details"}</summary>
                          {diff.length > 0 ? (
                            <table style={{ fontSize: 13, marginTop: 6 }}>
                              <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
                              <tbody>{diff.map((d) => <tr key={d.field}><td>{d.field || "value"}</td><td style={{ wordBreak: "break-word" }}>{show(d.from)}</td><td style={{ wordBreak: "break-word" }}>{show(d.to)}</td></tr>)}</tbody>
                            </table>
                          ) : (
                            <pre style={{ fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 320, overflow: "auto" }}>{JSON.stringify(r.after ?? r.before, null, 2)}</pre>
                          )}
                        </details>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {(page > 1 || more) && (
          <p style={{ display: "flex", gap: 16, marginBottom: 0 }}>
            {page > 1 && <Link href={link(page - 1)}>Newer</Link>}
            {more && <Link href={link(page + 1)}>Older</Link>}
          </p>
        )}
      </div>
    </div>
  );
}
