"use client";
import { useActionState, useState } from "react";
import { saveBlockAction } from "../../content-actions";
import { ImageAdd } from "../../image-upload";

type P = { id: number; type: string; data: Record<string, unknown>; country: string; enabled: boolean; uploads: boolean; countries: string[]; products: { handle: string; title: string; status: string }[] };
const s = (v: unknown) => (typeof v === "string" ? v : "");

export function BlockForm(props: P) {
  const { id, type, countries, products, uploads } = props;
  const [d, setD] = useState<Record<string, unknown>>(props.data);
  const [err, act, pending] = useActionState(saveBlockAction, null);
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const field = (k: string, label: string, rows = 0) => (
    <label className="sm w">{label}{rows ? <textarea rows={rows} value={s(d[k])} onChange={(e) => set(k, e.target.value)} /> : <input value={s(d[k])} onChange={(e) => set(k, e.target.value)} />}</label>
  );
  const handles = Array.isArray(d.handles) ? (d.handles as string[]) : [];
  const items = Array.isArray(d.items) ? (d.items as unknown[]) : [];
  return (
    <form action={act} className="panel fields">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="data" value={JSON.stringify(d)} />
      {(type === "hero" || type === "banner") && <>
        <div className="w" style={{ display: "grid", gap: 8 }}>
          {s(d.image) && <img src={s(d.image)} alt="" style={{ width: "100%", maxHeight: 240, objectFit: "cover", borderRadius: 8 }} />}
          <ImageAdd folder="banners" label={s(d.image) ? "Replace the picture" : "Picture"} onAdd={(url) => set("image", url)} />
          {!uploads && <span className="date">File upload turns on once a Blob store is connected in Vercel; links work now.</span>}
        </div>
        {field("title", "Headline")}
        {field("text", "Text", 3)}
        {field("ctaLabel", "Button text")}
        {field("ctaHref", "Button link, e.g. /collections/all")}
        {type === "banner" && <>
          <label className="sm">Background
            <select className="f" value={s(d.tone)} onChange={(e) => set("tone", e.target.value)}><option value="">White</option><option value="soft">Cream</option><option value="peach">Peach</option></select>
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={d.flip === true} onChange={(e) => set("flip", e.target.checked)} style={{ width: 18, minHeight: 18 }} /> Picture on the right</label>
        </>}
      </>}
      {type === "products" && <>
        {field("title", "Heading")}
        <div className="w"><span className="sm">Products, in the order they show</span>
          {products.map((p) => (
            <label key={p.handle} style={{ display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}>
              <input type="checkbox" style={{ width: 18, minHeight: 18 }} checked={handles.includes(p.handle)}
                onChange={(e) => set("handles", e.target.checked ? [...handles, p.handle] : handles.filter((h) => h !== p.handle))} />
              {p.title}{p.status !== "active" && <span className="date"> ({p.status}, hidden in store)</span>}
              {handles.includes(p.handle) && <span className="date">#{handles.indexOf(p.handle) + 1}</span>}
            </label>
          ))}
          <span className="date">Pick none to show every active product.</span>
        </div>
      </>}
      {type === "values" && [0, 1, 2].map((i) => {
        const it = (Array.isArray(items[i]) ? items[i] : ["", ""]) as string[];
        const put = (j: number, v: string) => { const next = [0, 1, 2].map((k) => (Array.isArray(items[k]) ? [...(items[k] as string[])] : ["", ""])); next[i][j] = v; set("items", next); };
        return (<div key={i} className="w fields">
          <label className="sm">Heading {i + 1}<input value={it[0] ?? ""} onChange={(e) => put(0, e.target.value)} /></label>
          <label className="sm">Line {i + 1}<input value={it[1] ?? ""} onChange={(e) => put(1, e.target.value)} /></label>
        </div>);
      })}
      {type === "journal" && <>{field("title", "Heading")}{field("blog", "Blog (news unless you have another)")}</>}
      {type === "soon" && <>
        {field("title", "Heading")}
        <label className="sm w">Product names, one per line
          <textarea rows={6} value={items.map(String).join("\n")} onChange={(e) => set("items", e.target.value.split("\n"))} /></label>
      </>}
      <label className="sm">Shows in
        <select className="f" name="country" defaultValue={props.country}><option value="">All countries</option>{countries.map((c) => <option key={c} value={c}>{c} only</option>)}</select>
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="enabled" defaultChecked={props.enabled} style={{ width: 18, minHeight: 18 }} /> Show on the store</label>
      {err && <p className="err w">{err}</p>}
      <button className="btn w" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
