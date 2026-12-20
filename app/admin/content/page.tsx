import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOCK_TYPES, allCountries, homeBlocks } from "@/lib/admin-content";
import { blockListAction } from "../content-actions";
import { blockLive } from "@/lib/store";

const whenUae = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const metadata = { title: "Home page" };
export const dynamic = "force-dynamic";

const title = (d: Record<string, unknown>) => (typeof d.title === "string" && d.title) || (Array.isArray(d.items) && Array.isArray(d.items[0]) ? String(d.items[0][0]) : "") || "Untitled";

export default async function Content() {
  await requireAdmin("cms");
  const [blocks, countries] = await Promise.all([homeBlocks(), allCountries()]);
  const Op = ({ id, op, label, extra }: { id: number; op: string; label: string; extra?: React.ReactNode }) => (
    <form action={blockListAction} style={{ display: "inline" }}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} />{extra}<button className="link">{label}</button></form>
  );
  return (
    <div className="wrap">
      <h1>Home page</h1>
      <p className="date">Blocks show top to bottom. A country copy replaces the all-countries block in the same spot for that country only. <Link href="/admin/content/preview" target="_blank">Preview the home page</Link> · <Link href="/" target="_blank">View the store</Link></p>
      <div className="panel" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th></th><th>Block</th><th>Shows in</th><th>On</th><th></th></tr></thead>
          <tbody>
            {blocks.map((b) => {
              const img = typeof b.data.image === "string" ? b.data.image : "";
              return (
                <tr key={b.id} style={b.enabled ? undefined : { opacity: 0.55 }}>
                  <td style={{ width: 70 }}>{img && <img src={img} alt="" width={64} height={40} style={{ objectFit: "cover", borderRadius: 4 }} />}</td>
                  <td><Link href={`/admin/content/${b.id}`}><b>{title(b.data)}</b></Link><br /><span className="date">{BLOCK_TYPES[b.type]?.label ?? b.type}{typeof b.data.mobileImage === "string" && b.data.mobileImage ? " · has a phone picture" : ""}</span></td>
                  <td>{b.country ?? "All countries"}</td>
                  <td>{!b.enabled ? "Hidden" : blockLive(b) ? (b.showUntil ? <>Shown<span className="date">until {whenUae(b.showUntil)}</span></> : "Shown")
                    : b.showFrom && b.showFrom > new Date() ? <span className="st confirmed">From {whenUae(b.showFrom)}</span> : <span className="st">Ended</span>}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Op id={b.id} op="up" label="↑" /> <Op id={b.id} op="down" label="↓" /> · <Op id={b.id} op="toggle" label={b.enabled ? "Hide" : "Show"} /> · <Link href={`/admin/content/${b.id}`}>Edit</Link>
                    {!b.country && <> · <form action={blockListAction} style={{ display: "inline" }}>
                      <input type="hidden" name="id" value={b.id} /><input type="hidden" name="op" value="copy" />
                      <select name="country" className="f" style={{ width: "auto", minHeight: 30, padding: "2px 6px" }}>{countries.map((c) => <option key={c.code}>{c.code}</option>)}</select>
                      <button className="link">Copy for country</button></form></>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Add a block</h3>
        <p className="date" style={{ marginTop: 0 }}>New blocks start hidden at the bottom, so you can fill them in first.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Object.entries(BLOCK_TYPES).map(([type, v]) => (
            <form key={type} action={blockListAction}><input type="hidden" name="op" value="add" /><input type="hidden" name="id" value="0" /><input type="hidden" name="type" value={type} />
              <button className="btn alt sm" title={v.help}>{v.label}</button></form>
          ))}
        </div>
      </div>
    </div>
  );
}
