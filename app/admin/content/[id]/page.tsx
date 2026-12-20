import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOCK_TYPES, allCountries, getBlock } from "@/lib/admin-content";
import { adminProducts } from "@/lib/admin-catalog";
import { uploadsReady } from "@/lib/upload";
import { dubaiLocal } from "@/lib/block-clean";
import { blockListAction } from "../../content-actions";
import { BlockForm } from "./block-form";

export const dynamic = "force-dynamic";
const whenUae = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short" });
export const metadata = { title: "Edit block" };

export default async function EditBlock({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("cms");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const b = await getBlock(Number(id) || 0);
  if (!b) notFound();
  const [countries, products] = await Promise.all([allCountries(), b.type === "products" || b.type === "soon" ? adminProducts() : Promise.resolve([])]);
  return (
    <div className="wrap" style={{ maxWidth: 820 }}>
      <p style={{ marginTop: 20 }}><Link href="/admin/content">← Home page</Link></p>
      <h1 style={{ marginBottom: 4 }}>{BLOCK_TYPES[b.type]?.label ?? b.type}</h1>
      <p className="date" style={{ marginTop: 0 }}>{BLOCK_TYPES[b.type]?.help}</p>
      {sp.saved && <p className="off" style={{ background: "#d8efd5" }}>Saved. {!b.enabled ? "It shows on the store once you switch it on."
        : b.showFrom && b.showFrom > new Date() ? `It goes live on ${whenUae(b.showFrom)} (UAE time).`
        : b.showUntil && b.showUntil <= new Date() ? "Its “show until” time has passed, so it's off the store." : "It shows on the store now."}</p>}
      <BlockForm
        id={b.id} type={b.type} data={b.data} country={b.country ?? ""} enabled={b.enabled} showFrom={dubaiLocal(b.showFrom)} showUntil={dubaiLocal(b.showUntil)} uploads={uploadsReady()}
        countries={countries.map((c) => c.code)} products={products.map((p) => ({ handle: p.handle, title: p.title, status: p.status, image: p.images[0]?.url ?? "" }))}
      />
      <form action={blockListAction} style={{ marginTop: 24 }}>
        <input type="hidden" name="id" value={b.id} /><input type="hidden" name="op" value="delete" />
        <button className="link" style={{ color: "#b42318" }}>Delete this block</button>
      </form>
    </div>
  );
}
