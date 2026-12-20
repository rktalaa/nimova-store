"use client";
import { useActionState, useState } from "react";
import { saveProductAction } from "../catalog-actions";
import { ImageAdd } from "../image-upload";
import { VideoAdd } from "../video-upload";

export type FormProduct = {
  id?: number; handle: string; sku: string; title: string; productType: string; ageFrom: string; status: "active" | "draft" | "archived";
  sortOrder: number; lead: string; points: string; body: string; weightGrams: string; tags: string;
  images: { url: string; alt: string }[]; videos: string[];
  pairsWith: string[]; sizeGuide: string; materials: string; care: string; faq: { q: string; a: string }[]; prices: Record<string, { amount: string; compareAt: string }>; stock: Record<string, string>;
};

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);

export function ProductForm({ init, uploads, videoUploads, others = [] }: { init: FormProduct; uploads: boolean; videoUploads: boolean; others?: { handle: string; title: string; status: string }[] }) {
  const [p, setP] = useState(init);
  const [err, act, pending] = useActionState(saveProductAction, null);
  const set = <K extends keyof FormProduct>(k: K, v: FormProduct[K]) => setP((x) => ({ ...x, [k]: v }));
  const moveImg = (i: number, d: number) => setP((x) => {
    const im = [...x.images]; const j = i + d; if (j < 0 || j >= im.length) return x;
    [im[i], im[j]] = [im[j], im[i]]; return { ...x, images: im };
  });
  const text = (k: "title" | "sku" | "productType" | "ageFrom" | "lead" | "weightGrams" | "tags", label: string, extra?: object) => (
    <label className="sm">{label}<input value={p[k]} onChange={(e) => set(k, e.target.value)} {...extra} /></label>
  );
  return (
    <form action={act} className="adm-grid">
      <input type="hidden" name="payload" value={JSON.stringify({ ...p, stock: undefined })} />
      <div>
        <div className="panel fields">
          <label className="sm w">Title<input value={p.title} required onChange={(e) => setP((x) => ({ ...x, title: e.target.value, handle: x.id || x.handle !== slug(x.title) ? x.handle : slug(e.target.value) }))} /></label>
          <label className="sm w">Web address: /products/<input value={p.handle} required onChange={(e) => set("handle", e.target.value.toLowerCase())} /></label>
          {text("sku", "SKU", { required: true })}
          {text("productType", "Type, e.g. Cutlery")}
          {text("ageFrom", "Age, e.g. 6M+")}
          {text("weightGrams", "Weight in grams", { inputMode: "numeric" })}
          <label className="sm w">Short line under the price{<input value={p.lead} onChange={(e) => set("lead", e.target.value)} />}</label>
          <label className="sm w">Bullet points, one per line<textarea rows={4} value={p.points} onChange={(e) => set("points", e.target.value)} /></label>
          <label className="sm w">Description<textarea rows={5} value={p.body} onChange={(e) => set("body", e.target.value)} /></label>
          <label className="sm w">Tags, separated by commas<input value={p.tags} onChange={(e) => set("tags", e.target.value)} /></label>
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Images</h3>
          <p className="date" style={{ marginTop: 0 }}>The first image is the main one.{!uploads && " File upload turns on once a Blob store is connected in Vercel; links work now."}</p>
          {p.images.map((im, i) => (
            <div key={im.url + i} style={{ display: "grid", gridTemplateColumns: "64px 1fr auto", gap: 10, alignItems: "center", marginBottom: 10 }}>
              <img src={im.url} alt="" width={64} height={64} style={{ objectFit: "cover", borderRadius: 6, background: "#eee" }} />
              <input placeholder="Image description for screen readers" value={im.alt} onChange={(e) => setP((x) => ({ ...x, images: x.images.map((y, j) => (j === i ? { ...y, alt: e.target.value } : y)) }))} />
              <span style={{ display: "flex", gap: 4 }}>
                <button type="button" className="link" onClick={() => moveImg(i, -1)} aria-label="Move up">↑</button>
                <button type="button" className="link" onClick={() => moveImg(i, 1)} aria-label="Move down">↓</button>
                <button type="button" className="link" onClick={() => setP((x) => ({ ...x, images: x.images.filter((_, j) => j !== i) }))}>Remove</button>
              </span>
            </div>
          ))}
          <ImageAdd folder="products" multiple label={p.images.length ? "Add more images" : "Add images"} onAdd={(url) => setP((x) => ({ ...x, images: [...x.images, { url, alt: "" }] }))} />
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Videos</h3>
          <p className="date" style={{ marginTop: 0 }}>Shown after the images on the product page.{!videoUploads && " Video upload turns on once a Blob store is connected in Vercel; YouTube, Vimeo and .mp4 links work now."}</p>
          {p.videos.map((v, i) => (
            <div key={v + i} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", marginBottom: 10 }}>
              <a href={v} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>{v.replace(/^https:\/\//, "").slice(0, 90)}</a>
              <span style={{ display: "flex", gap: 4 }}>
                <button type="button" className="link" onClick={() => setP((x) => { const vs = [...x.videos]; if (i > 0) [vs[i - 1], vs[i]] = [vs[i], vs[i - 1]]; return { ...x, videos: vs }; })} aria-label="Move up">↑</button>
                <button type="button" className="link" onClick={() => setP((x) => ({ ...x, videos: x.videos.filter((_, j) => j !== i) }))}>Remove</button>
              </span>
            </div>
          ))}
          {p.videos.length < 10 && <VideoAdd uploads={videoUploads} onAdd={(url) => setP((x) => ({ ...x, videos: [...x.videos, url] }))} />}
        </div>
        <div className="panel fields">
          <h3 style={{ marginTop: 0 }} className="w">Guides</h3>
          <p className="date w" style={{ marginTop: 0 }}>Optional. Each one filled in shows as a section that opens on the product page. Leave empty to hide it. A blank line starts a new paragraph.</p>
          <label className="sm w">Size guide<textarea rows={3} value={p.sizeGuide} onChange={(e) => set("sizeGuide", e.target.value)} /></label>
          <label className="sm w">Materials<textarea rows={3} value={p.materials} onChange={(e) => set("materials", e.target.value)} /></label>
          <label className="sm w">Care<textarea rows={3} value={p.care} onChange={(e) => set("care", e.target.value)} /></label>
          <div className="w">
            <h4 style={{ margin: "8px 0 6px" }}>Questions and answers</h4>
            {p.faq.map((x, i) => (
              <div key={i} style={{ display: "grid", gap: 6, marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid var(--line)" }}>
                <input placeholder="Question" value={x.q} aria-label={`Question ${i + 1}`} onChange={(e) => setP((y) => ({ ...y, faq: y.faq.map((z, j) => (j === i ? { ...z, q: e.target.value } : z)) }))} />
                <textarea rows={2} placeholder="Answer" value={x.a} aria-label={`Answer ${i + 1}`} onChange={(e) => setP((y) => ({ ...y, faq: y.faq.map((z, j) => (j === i ? { ...z, a: e.target.value } : z)) }))} />
                <span style={{ display: "flex", gap: 4 }}>
                  <button type="button" className="link" onClick={() => setP((y) => { const f = [...y.faq]; if (i > 0) [f[i - 1], f[i]] = [f[i], f[i - 1]]; return { ...y, faq: f }; })} aria-label="Move up">↑</button>
                  <button type="button" className="link" onClick={() => setP((y) => ({ ...y, faq: y.faq.filter((_, j) => j !== i) }))}>Remove</button>
                </span>
              </div>
            ))}
            {p.faq.length < 20 && <button type="button" className="btn alt sm" onClick={() => setP((y) => ({ ...y, faq: [...y.faq, { q: "", a: "" }] }))}>Add a question</button>}
          </div>
        </div>
      </div>
      <div>
        <div className="panel fields">
          <label className="sm w">Status
            <select className="f" value={p.status} onChange={(e) => set("status", e.target.value as FormProduct["status"])}>
              <option value="active">Active: on sale</option><option value="draft">Draft: hidden</option><option value="archived">Archived: hidden, kept for old orders</option>
            </select>
          </label>
          <label className="sm w">Order in lists (lower comes first)<input inputMode="numeric" value={String(p.sortOrder)} onChange={(e) => set("sortOrder", Number(e.target.value) || 0)} /></label>
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Pairs well with</h3>
          <p className="date" style={{ marginTop: 0 }}>Products shown under this one, in the order you tick them (up to 8). Tick none and the store shows the first three others.</p>
          {others.map((o) => {
            const at = p.pairsWith.indexOf(o.handle);
            return (
              <label key={o.handle} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <input type="checkbox" style={{ width: 18, minHeight: 18 }} checked={at >= 0} disabled={at < 0 && p.pairsWith.length >= 8}
                  onChange={(e) => set("pairsWith", e.target.checked ? [...p.pairsWith, o.handle] : p.pairsWith.filter((h) => h !== o.handle))} />
                <span>{at >= 0 && <b>{at + 1}. </b>}{o.title}{o.status !== "active" && <span className="date"> ({o.status}, hidden)</span>}</span>
              </label>
            );
          })}
          {p.pairsWith.filter((h) => !others.some((o) => o.handle === h)).map((h) => (
            <p key={h} className="date">{h} is no longer in the store. <button type="button" className="link" onClick={() => set("pairsWith", p.pairsWith.filter((x) => x !== h))}>Remove</button></p>
          ))}
          {!others.length && <p className="date">Add more products first.</p>}
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Prices</h3>
          <p className="date" style={{ marginTop: 0 }}>Leave a price empty and the product isn&apos;t sold in that currency. &ldquo;Was&rdquo; shows a crossed-out price.</p>
          {Object.entries(p.prices).map(([c, v]) => (
            <div key={c} className="fields" style={{ marginBottom: 8 }}>
              <label className="sm">{c} price<input inputMode="decimal" value={v.amount} onChange={(e) => setP((x) => ({ ...x, prices: { ...x.prices, [c]: { ...v, amount: e.target.value } } }))} /></label>
              <label className="sm">{c} was<input inputMode="decimal" value={v.compareAt} onChange={(e) => setP((x) => ({ ...x, prices: { ...x.prices, [c]: { ...v, compareAt: e.target.value } } }))} /></label>
            </div>
          ))}
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Stock by warehouse</h3>
          {Object.entries(p.stock).map(([w, v]) => (
            <div key={w} className="row" style={{ marginBottom: 6 }}><span>{w}</span><b>{v || "0"}</b></div>
          ))}
          {!Object.keys(p.stock).length && <p className="date">Add a warehouse in the Warehouses tab first.</p>}
          <p style={{ marginBottom: 0 }}><a href="/admin/inventory">Change stock in Inventory</a></p>
        </div>
        {err && <p className="err">{err}</p>}
        <button className="btn" disabled={pending} style={{ width: "100%" }}>{pending ? "Saving…" : "Save product"}</button>
      </div>
    </form>
  );
}
