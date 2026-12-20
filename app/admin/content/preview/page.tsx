import Link from "next/link";
import { Blocks } from "@/components/blocks";
import { requireAdmin } from "@/lib/admin-auth";
import { allCountries, getBlock, previewBlocks } from "@/lib/admin-content";
import { cleanBlock, dubaiLocal, dubaiTime } from "@/lib/block-clean";
import { countryFor } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home page preview" };

/**
 * The home page as shoppers in a country will see it, for signed-in admins only. It can show a moment in the future
 * (to check scheduled blocks), and one block with changes not saved yet (from the block form's Preview button).
 */
export default async function HomePreview({ searchParams }: { searchParams: Promise<{ cc?: string; at?: string; id?: string; d?: string }> }) {
  await requireAdmin("cms");
  const sp = await searchParams;
  const countries = await allCountries();
  const cc = (sp.cc ?? "").toUpperCase();
  const country = await countryFor(countries.some((c) => c.code === cc) ? cc : "AE");
  const at = dubaiTime(sp.at) ?? new Date();
  let draft: { id: number; data: Record<string, unknown>; country: string | null } | undefined;
  let note = "";
  if (sp.id && sp.d) {
    const b = await getBlock(Number(sp.id) || 0);
    let raw: unknown = null;
    try { raw = JSON.parse(sp.d); } catch { /* shown below */ }
    const cleaned = b && raw && typeof raw === "object" ? cleanBlock(b.type, raw as Record<string, unknown>) : "This block was deleted, or the preview link is broken.";
    if (typeof cleaned === "string") note = cleaned;
    else if (b) draft = { id: b.id, data: cleaned, country: b.country };
  }
  const blocks = await previewBlocks(country.code, at, draft);
  return (
    <div className="wrap">
      <div className="row"><h1>Home page preview</h1><Link href={draft ? `/admin/content/${draft.id}` : "/admin/content"}>← Back</Link></div>
      <p className="preview-bar">
        Only you can see this. {draft ? "The block you're editing shows with its changes, even if they aren't saved, it's switched off or it's scheduled for later. " : ""}
        Save your changes to put them on the store.
      </p>
      {note && <p className="off" role="alert">{note}</p>}
      <form className="panel" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
        {sp.id && <input type="hidden" name="id" value={sp.id} />}
        {sp.d && <input type="hidden" name="d" value={sp.d} />}
        <label className="sm">Country<select className="f" name="cc" defaultValue={country.code}>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
        <label className="sm">As on (UAE time)<input type="datetime-local" name="at" defaultValue={dubaiLocal(at)} /></label>
        <button className="btn sm">Show</button>
      </form>
      <div className="home-prev"><main>{blocks.length ? <Blocks blocks={blocks} country={country} /> : <p className="empty">No blocks show at this time.</p>}</main></div>
    </div>
  );
}
