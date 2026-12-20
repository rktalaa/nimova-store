"use client";
import { useActionState, useState } from "react";
import type { Colours, FooterColumn, Link, Theme } from "@/lib/theme";
import { ImageAdd } from "../image-upload";
import { resetThemeAction, saveAnalyticsAction, saveThemeAction } from "../theme-actions";

const HEX = /^#[0-9a-f]{6}$/i;
const fontCss: Record<string, string> = { barlow: "var(--f-barlow)", inter: "var(--f-inter)", quicksand: "var(--f-quicksand)", hanken: "var(--f-hanken)", poppins: "var(--f-poppins)" };
/** Dark or light text on a colour, as the store works it out (lib/theme.ts inkFor), for the preview. */
const ink = (hex: string) => {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return 1.05 / (lum + 0.05) > (lum + 0.05) / 0.0575 ? "#ffffff" : "#151515";
};

/** A list of links (label and address) that can be added to, removed from and put in order. */
function LinksEditor({ links, onChange, max, add = "Add a link" }: { links: Link[]; onChange: (l: Link[]) => void; max: number; add?: string }) {
  const put = (i: number, k: keyof Link, v: string) => onChange(links.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const move = (i: number, by: number) => { const n = [...links]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); onChange(n); };
  return (
    <div className="th-links">
      {links.map((l, i) => (
        <div key={i} className="th-link">
          <input value={l.label} placeholder="Label" aria-label="Label" maxLength={60} onChange={(e) => put(i, "label", e.target.value)} />
          <input value={l.href} placeholder="/pages/… or https://…" aria-label="Link" onChange={(e) => put(i, "href", e.target.value)} />
          <span className="acts">
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" aria-label="Move down" disabled={i === links.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" aria-label="Remove" onClick={() => onChange(links.filter((_, j) => j !== i))}>✕</button>
          </span>
        </div>
      ))}
      {links.length < max && <button type="button" className="btn alt sm" style={{ justifySelf: "start" }} onClick={() => onChange([...links, { label: "", href: "" }])}>{add}</button>}
    </div>
  );
}

export function ThemeForm({ theme, defaults, labels, fonts }: {
  theme: Theme; defaults: { colours: Colours; nav: Link[]; footer: FooterColumn[] }; labels: Record<keyof Colours, string>; fonts: Record<string, string>;
}) {
  const [th, setTh] = useState<Theme>(theme);
  const [nav, setNav] = useState<Link[]>(theme.nav ?? defaults.nav);
  const [ownFooter, setOwnFooter] = useState(!!theme.footer);
  const [footer, setFooter] = useState<FooterColumn[]>(theme.footer ?? defaults.footer);
  const [err, action, pending] = useActionState(saveThemeAction, null);
  const set = <K extends keyof Theme>(k: K, v: Theme[K]) => setTh((x) => ({ ...x, [k]: v }));
  const colour = (k: keyof Colours) => (HEX.test(th.colours[k]) ? th.colours[k] : defaults.colours[k]);
  const setColour = (k: keyof Colours, v: string) => setTh((x) => ({ ...x, colours: { ...x.colours, [k]: v } }));
  const payload = { ...th, nav, footer: ownFooter ? footer : null };
  const putCol = (i: number, c: FooterColumn) => setFooter(footer.map((x, j) => (j === i ? c : x)));

  return (
    <>
      <form action={action}>
        <input type="hidden" name="theme" value={JSON.stringify(payload)} />
        <div className="th-grid">
          <div>
            <div className="panel">
              <h2>Colours</h2>
              <div className="th-colours">
                {(Object.keys(labels) as (keyof Colours)[]).map((k) => (
                  <label key={k} className="th-colour">
                    <span>{labels[k]}</span>
                    <input type="color" value={colour(k)} onChange={(e) => setColour(k, e.target.value)} aria-label={`${labels[k]} colour`} />
                    <div style={{ display: "flex", gap: 4 }}>
                      <input value={th.colours[k] || ""} placeholder={defaults.colours[k]} maxLength={7} onChange={(e) => setColour(k, e.target.value.trim())} aria-label={`${labels[k]} hex code`} />
                      {th.colours[k] && <button type="button" className="link" title="Use the store's own colour" onClick={() => setColour(k, "")}>Reset</button>}
                    </div>
                  </label>
                ))}
              </div>
              <p className="date" style={{ margin: "12px 0 0" }}>Text on the header, buttons, offer strip and sale badges turns dark or light by itself so it stays readable. Phones set to dark mode keep the store&apos;s dark background and text.</p>
            </div>

            <div className="panel fields">
              <h2 className="w">Fonts</h2>
              <label className="sm">Headings<select className="f" value={th.headFont} onChange={(e) => set("headFont", e.target.value as Theme["headFont"])}>{Object.entries(fonts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className="sm">Text<select className="f" value={th.bodyFont} onChange={(e) => set("bodyFont", e.target.value as Theme["bodyFont"])}>{Object.entries(fonts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            </div>

            <div className="panel fields">
              <h2 className="w">Logo and favicon</h2>
              <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                <b style={{ fontSize: 14 }}>Logo</b>
                {th.logoUrl ? <div style={{ background: colour("header"), padding: 12, borderRadius: 10 }}><img src={th.logoUrl} alt="" style={{ height: 34, width: "auto" }} /></div>
                  : <span className="date">None: the header shows the “nimova” wordmark.</span>}
                <ImageAdd folder="brand" label={th.logoUrl ? "Replace the logo" : "Logo"} onAdd={(u) => set("logoUrl", u)} />
                {th.logoUrl && <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => set("logoUrl", "")}>Use the wordmark again</button>}
                <span className="date">A PNG or WebP with a see-through background works best. It shows about 34 pixels tall on the header colour.</span>
              </div>
              <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                <b style={{ fontSize: 14 }}>Favicon (the icon in the browser tab)</b>
                {th.faviconUrl ? <img src={th.faviconUrl} alt="" style={{ width: 48, height: 48, objectFit: "contain", border: "1px solid var(--line)", borderRadius: 8 }} /> : <span className="date">None yet.</span>}
                <ImageAdd folder="brand" label={th.faviconUrl ? "Replace the favicon" : "Favicon"} onAdd={(u) => set("faviconUrl", u)} />
                {th.faviconUrl && <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => set("faviconUrl", "")}>Remove the favicon</button>}
                <span className="date">A square PNG, at least 192 × 192.</span>
              </div>
            </div>

            <div className="panel fields">
              <h2 className="w">Announcement bar</h2>
              <label className="sm w">Text (optional; the bar shows above the header only when there is text)<input value={th.announcement} maxLength={160} onChange={(e) => set("announcement", e.target.value)} placeholder="e.g. Orders placed by 2pm ship the same day" /></label>
              <label className="sm w">Link when tapped (optional)<input value={th.announcementHref} onChange={(e) => set("announcementHref", e.target.value)} placeholder="/policies/shipping-policy" /></label>
            </div>

            <div className="panel">
              <h2>Header menu</h2>
              <p className="date" style={{ marginTop: -4 }}>The links in the header on computers and in the phone menu, in this order.</p>
              <LinksEditor links={nav} onChange={setNav} max={10} />
              <button type="button" className="link" style={{ marginTop: 8 }} onClick={() => setNav(defaults.nav)}>Put back the built-in menu</button>
            </div>

            <div className="panel">
              <h2>Footer columns</h2>
              <label className="jr-switch" style={{ marginBottom: 10 }}>
                <input type="checkbox" checked={ownFooter} onChange={(e) => { setOwnFooter(e.target.checked); if (e.target.checked && !theme.footer) setFooter(defaults.footer); }} />
                <span>Use my own footer columns</span>
              </label>
              {!ownFooter
                ? <p className="date" style={{ margin: 0 }}>Now: the store&apos;s own columns (Shop, Nimova, Help). Their page links follow the store pages ticked “Show in footer” under Pages → Store pages, in that order. The Follow us icons always show.</p>
                : <div style={{ display: "grid", gap: 12 }}>
                    {footer.map((c, i) => (
                      <div key={i} className="th-col">
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input value={c.title} placeholder="Column title" aria-label="Column title" maxLength={40} onChange={(e) => putCol(i, { ...c, title: e.target.value })} />
                          <button type="button" className="link" style={{ color: "#b42318", whiteSpace: "nowrap" }} onClick={() => setFooter(footer.filter((_, j) => j !== i))}>Remove column</button>
                        </div>
                        <LinksEditor links={c.links} onChange={(links) => putCol(i, { ...c, links })} max={12} />
                      </div>
                    ))}
                    {footer.length < 4 && <button type="button" className="btn alt sm" style={{ justifySelf: "start" }} onClick={() => setFooter([...footer, { title: "", links: [] }])}>Add a column</button>}
                  </div>}
            </div>
            {err && <p className="off" role="alert">{err}</p>}
            <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save theme"}</button>
          </div>

          <aside className="th-prev" aria-label="Preview">
            {th.announcement && <div className="pv-announce" style={{ fontFamily: fontCss[th.bodyFont] }}>{th.announcement}</div>}
            <div className="pv-strip" style={{ background: colour("offer"), color: ink(colour("offer")), fontFamily: fontCss[th.bodyFont] }}>New here? Get 20% off<b>NIMOVA</b></div>
            <div className="pv-head" style={{ background: colour("header"), color: ink(colour("header")), fontFamily: fontCss[th.bodyFont] }}>
              {th.logoUrl ? <span className="pv-logo"><img src={th.logoUrl} alt="" /></span> : <span className="pv-logo" style={{ fontFamily: fontCss[th.headFont] }}>nimova</span>}
              {nav.slice(0, 3).map((l, i) => <span key={i} style={{ opacity: 0.8 }}>{l.label}</span>)}
            </div>
            <div className="pv-body" style={{ background: colour("bg"), color: colour("text"), fontFamily: fontCss[th.bodyFont] }}>
              <span className="pv-badge" style={{ background: colour("sale"), color: ink(colour("sale")) }}>Festival sale</span>
              <h3 style={{ fontFamily: fontCss[th.headFont] }}>Mealtimes made easy</h3>
              <p>Stainless suction bowls, weaning sets and first spoons.</p>
              <span className="pv-btn" style={{ background: colour("button"), color: ink(colour("button")) }}>Shop now</span>
            </div>
          </aside>
        </div>
      </form>
      <form action={resetThemeAction} style={{ margin: "14px 0 0" }}>
        <button className="link" onClick={(e) => { if (!window.confirm("Put the whole theme back to the store's own look? Your colours, fonts, logo, menu and footer changes go.")) e.preventDefault(); }}>Put everything back to the store&apos;s own look</button>
      </form>
    </>
  );
}

/** Google Analytics and Meta pixel. Empty means nothing loads; with an ID, it loads only for shoppers who accept cookies. */
export function AnalyticsForm({ ga4, metaPixel }: { ga4: string; metaPixel: string }) {
  const [msg, action, pending] = useActionState(saveAnalyticsAction, null);
  return (
    <form action={action} className="panel fields" style={{ marginTop: 28 }}>
      <h2 className="w">Analytics</h2>
      <p className="date w" style={{ marginTop: -8 }}>Leave both empty and nothing loads. With an ID, shoppers see a cookie choice (Accept or Only necessary), and the script loads only for those who accept.</p>
      <label className="sm">Google Analytics 4 measurement ID<input name="ga4" defaultValue={ga4} placeholder="G-XXXXXXXXXX" autoComplete="off" /></label>
      <label className="sm">Meta (Facebook) pixel ID<input name="metaPixel" defaultValue={metaPixel} placeholder="e.g. 1234567890123456" inputMode="numeric" autoComplete="off" /></label>
      {msg === "saved" ? <p className="off ok w" role="status">Saved.</p> : msg ? <p className="off w" role="alert">{msg}</p> : null}
      <button className="btn w" disabled={pending} style={{ justifySelf: "start" }}>{pending ? "Saving…" : "Save analytics"}</button>
    </form>
  );
}
