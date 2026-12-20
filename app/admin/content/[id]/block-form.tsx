"use client";
import { useActionState, useState } from "react";
import { saveBlockAction } from "../../content-actions";
import { ImageAdd } from "../../image-upload";

type P = { id: number; type: string; data: Record<string, unknown>; country: string; enabled: boolean; showFrom: string; showUntil: string; uploads: boolean; countries: string[]; products: { handle: string; title: string; status: string; image: string }[] };
type Tile = { image: string; title: string; href: string };
type SoonItem = { title: string; image: string; href: string };
const soonItem = (x: unknown): SoonItem => typeof x === "string" ? { title: x, image: "", href: "" }
  : x && typeof x === "object" ? { title: s((x as SoonItem).title), image: s((x as SoonItem).image), href: s((x as SoonItem).href) } : { title: "", image: "", href: "" };
const s = (v: unknown) => (typeof v === "string" ? v : "");

export function BlockForm(props: P) {
  const { id, type, countries, products, uploads } = props;
  const [d, setD] = useState<Record<string, unknown>>(props.data);
  const [err, act, pending] = useActionState(saveBlockAction, null);
  const [country, setCountry] = useState(props.country);
  /** Opens the home page with this block as it is in the form, saved or not. Only signed-in admins can open it. */
  const preview = () => {
    const q = new URLSearchParams({ id: String(id), d: JSON.stringify(d), cc: country || countries[0] || "AE" });
    window.open(`/admin/content/preview?${q}`, "_blank", "noopener");
  };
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
        <div className="w" style={{ display: "grid", gap: 8, padding: 12, border: "1px dashed var(--line)", borderRadius: 10 }}>
          <b style={{ fontSize: 14 }}>Phone picture (optional)</b>
          <span className="date" style={{ marginTop: -4 }}>Phones show the picture above unless you add one here. A tall picture works best on phones, about 4:5 (for example 1080 × 1350).</span>
          {s(d.mobileImage) && <img src={s(d.mobileImage)} alt="" style={{ width: 160, aspectRatio: "4/5", objectFit: "cover", borderRadius: 8 }} />}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <ImageAdd folder="banners" label={s(d.mobileImage) ? "Replace the phone picture" : "Add a phone picture"} onAdd={(url) => set("mobileImage", url)} />
            {s(d.mobileImage) && <button type="button" className="btn alt sm" onClick={() => set("mobileImage", "")}>Use the main picture on phones</button>}
          </div>
        </div>
        {type === "hero" && <>
          <label className="sm">Look
            <select className="f" value={s(d.style)} onChange={(e) => set("style", e.target.value)}><option value="">Photo with text on it</option><option value="offer">Sale banner (offer, code and product picture)</option></select>
          </label>
          {s(d.style) === "offer" && <>
            {field("eyebrow", "Small label above the headline, e.g. Festival sale")}
            {field("highlight", "Big offer line, e.g. Flat 20% off")}
            {field("highlightSub", "Under the offer line, e.g. your first order")}
            {field("code", "Discount code to show with a Copy button (shows only while the code is live)")}
            <div className="w" style={{ display: "grid", gap: 8, padding: 12, border: "1px dashed var(--line)", borderRadius: 10 }}>
              <b style={{ fontSize: 14 }}>Second picture (optional)</b>
              <span className="date" style={{ marginTop: -4 }}>Blended with the main picture on the banner background, for a mix of two products. Product photos on a plain white or light background work best.</span>
              {s(d.image2) && <img src={s(d.image2)} alt="" style={{ width: 120, aspectRatio: "1/1", objectFit: "cover", borderRadius: 8 }} />}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <ImageAdd folder="banners" label={s(d.image2) ? "Replace the second picture" : "Add a second picture"} onAdd={(url) => set("image2", url)} />
                {s(d.image2) && <button type="button" className="btn alt sm" onClick={() => set("image2", "")}>Remove the second picture</button>}
              </div>
            </div>
            <span className="date w">A product picture on a plain background works best for the sale banner.</span>
          </>}
        </>}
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
      {type === "soon" && (() => {
        const list = items.map(soonItem);
        const put = (i: number, k: keyof SoonItem, v: string) => set("items", list.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
        const move = (i: number, by: number) => { const n = [...list]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); set("items", n); };
        return <>
          {field("title", "Heading")}
          <div className="w" style={{ display: "grid", gap: 12 }}>
            <span className="sm">Products in this row, in the order they show. Each one shows its picture with the name under it; a product with no picture shows as a coloured tile.</span>
            {list.map((it, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "96px 1fr", gap: 12, padding: 12, border: "1px solid var(--line, #e5e5e5)", borderRadius: 10 }}>
                <div>{it.image ? <img src={it.image} alt="" style={{ width: 96, height: 96, objectFit: "contain", background: "#fff", borderRadius: 8 }} />
                  : <div style={{ width: 96, height: 96, borderRadius: 8, background: "#f3eee7", display: "grid", placeItems: "center", fontSize: 12, color: "#777" }}>No picture</div>}</div>
                <div style={{ display: "grid", gap: 6 }}>
                  <label className="sm">Name<input value={it.title} maxLength={120} onChange={(e) => put(i, "title", e.target.value)} /></label>
                  <ImageAdd folder="banners" label={it.image ? "Replace the picture" : "Picture"} onAdd={(url) => put(i, "image", url)} />
                  <label className="sm">Link when clicked (empty: not clickable), e.g. /products/straw-cup<input value={it.href} onChange={(e) => put(i, "href", e.target.value)} /></label>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {i > 0 && <button type="button" className="btn alt sm" onClick={() => move(i, -1)}>Move left</button>}
                    {i < list.length - 1 && <button type="button" className="btn alt sm" onClick={() => move(i, 1)}>Move right</button>}
                    {it.image && <button type="button" className="btn alt sm" onClick={() => put(i, "image", "")}>Remove picture</button>}
                    <button type="button" className="btn alt sm" style={{ color: "#b42318" }} onClick={() => set("items", list.filter((_, j) => j !== i))}>Remove</button>
                  </div>
                </div>
              </div>
            ))}
            {list.length < 12 && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button type="button" className="btn alt sm" onClick={() => set("items", [...list, { title: "", image: "", href: "" }])}>Add a product</button>
              {products.length > 0 && <select className="f" value="" onChange={(e) => {
                const p = products.find((x) => x.handle === e.target.value);
                if (p) set("items", [...list, { title: p.title, image: p.image, href: p.status === "active" ? `/products/${p.handle}` : "" }]);
              }} style={{ maxWidth: 320 }}>
                <option value="">or add one from your products…</option>
                {products.map((p) => <option key={p.handle} value={p.handle}>{p.title}{p.status !== "active" ? ` (${p.status})` : ""}</option>)}
              </select>}
            </div>}
            {!uploads && <span className="date">File upload turns on once a Blob store is connected in Vercel; pasted picture links work now.</span>}
          </div>
        </>;
      })()}
      {type === "tiles" && (() => {
        const list: Tile[] = items.map((x) => { const o = (x ?? {}) as Tile; return { image: s(o.image), title: s(o.title), href: s(o.href) }; });
        const put = (i: number, k: keyof Tile, v: string) => set("items", list.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
        const move = (i: number, by: number) => { const n = [...list]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); set("items", n); };
        return <>
          {field("title", "Heading (optional), e.g. Shop by age")}
          <div className="w" style={{ display: "grid", gap: 12 }}>
            <span className="sm">Tiles, left to right. Two to four. Upright pictures work best (about 4:5); on phones three tiles show as one wide tile and two below.</span>
            {list.map((it, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "96px 1fr", gap: 12, padding: 12, border: "1px solid var(--line, #e5e5e5)", borderRadius: 10 }}>
                <div>{it.image ? <img src={it.image} alt="" style={{ width: 96, aspectRatio: "4/5", objectFit: "cover", borderRadius: 8 }} />
                  : <div style={{ width: 96, aspectRatio: "4/5", borderRadius: 8, background: "#f3eee7", display: "grid", placeItems: "center", fontSize: 12, color: "#777" }}>No picture</div>}</div>
                <div style={{ display: "grid", gap: 6 }}>
                  <label className="sm">Name<input value={it.title} maxLength={80} onChange={(e) => put(i, "title", e.target.value)} placeholder="e.g. 6 months+" /></label>
                  <ImageAdd folder="banners" label={it.image ? "Replace the picture" : "Picture"} onAdd={(url) => put(i, "image", url)} />
                  <label className="sm">Link, e.g. /collections/all/6m<input value={it.href} onChange={(e) => put(i, "href", e.target.value)} /></label>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {i > 0 && <button type="button" className="btn alt sm" onClick={() => move(i, -1)}>Move left</button>}
                    {i < list.length - 1 && <button type="button" className="btn alt sm" onClick={() => move(i, 1)}>Move right</button>}
                    {list.length > 2 && <button type="button" className="btn alt sm" style={{ color: "#b42318" }} onClick={() => set("items", list.filter((_, j) => j !== i))}>Remove</button>}
                  </div>
                </div>
              </div>
            ))}
            {list.length < 4 && <button type="button" className="btn alt sm" style={{ justifySelf: "start" }} onClick={() => set("items", [...list, { image: "", title: "", href: "" }])}>Add a tile</button>}
          </div>
        </>;
      })()}
      <label className="sm">Shows in
        <select className="f" name="country" value={country} onChange={(e) => setCountry(e.target.value)}><option value="">All countries</option>{countries.map((c) => <option key={c} value={c}>{c} only</option>)}</select>
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="enabled" defaultChecked={props.enabled} style={{ width: 18, minHeight: 18 }} /> Show on the store</label>
      <div className="w sched">
        <label className="sm">Show from (UAE time, optional)<input type="datetime-local" name="showFrom" defaultValue={props.showFrom} /></label>
        <label className="sm">Show until (UAE time, optional)<input type="datetime-local" name="showUntil" defaultValue={props.showUntil} /></label>
        <span className="date" style={{ gridColumn: "1/-1", marginTop: -4 }}>For a campaign: leave the block switched on and it goes live and ends on its own, within 5 minutes of these times. Empty means straight away and no end.</span>
      </div>
      {err && <p className="err w">{err}</p>}
      <div className="w" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn" disabled={pending} style={{ flex: 1 }}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" className="btn alt" onClick={preview}>Preview the home page</button>
      </div>
    </form>
  );
}
