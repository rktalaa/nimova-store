"use client";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { cleanHtml, tidyHtml } from "@/lib/html";
import { ImageAdd } from "../../../image-upload";
import { deletePageAction, savePageAction } from "../../../page-actions";

type Page = { handle: string; title: string; bodyHtml: string; updated: string; published: boolean; showInFooter: boolean; seoTitle: string; seoDescription: string };

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const leftovers = (html: string) => /\{\{|\{%|shopify/i.test(html);

/** Edits a policy or store page, with a preview of how it looks on the store, on desktop and on a phone. */
export function PageEditor({ page, path, site, saved, deletable, policy }: { page: Page; path: string; site: string; saved: boolean; deletable: boolean; policy: boolean }) {
  const isNew = !page.handle;
  const [published, setPublished] = useState(page.published);
  const [inFooter, setInFooter] = useState(page.showInFooter);
  const [seoTitle, setSeoTitle] = useState(page.seoTitle);
  const [seoDescription, setSeoDescription] = useState(page.seoDescription);
  const [title, setTitle] = useState(page.title);
  const [html, setHtml] = useState(page.bodyHtml);
  const [newHandle, setNewHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [raw, setRaw] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [err, action, pending] = useActionState(savePageAction, null);
  const ed = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);

  const handle = isNew ? (handleTouched ? newHandle : slug(title)) : page.handle;
  const shownPath = isNew ? `/pages/${handle || "…"}` : path;
  const body = useMemo(() => tidyHtml(cleanHtml(html)), [html]);
  const edit = (next: string) => { setHtml(next); setDirty(true); };

  // The editable area is filled from state only when it is (re)shown, so typing never jumps the cursor.
  useEffect(() => {
    if (mode === "write" && !raw && ed.current && ed.current.innerHTML !== html) ed.current.innerHTML = html;
  }, [mode, raw]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty && !pending) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pending]);

  useEffect(() => {
    const keep = () => {
      const sel = document.getSelection();
      if (sel?.rangeCount && ed.current?.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", keep);
    return () => document.removeEventListener("selectionchange", keep);
  }, []);

  const sync = () => { if (ed.current) edit(ed.current.innerHTML); };
  const focusBack = () => {
    ed.current?.focus();
    const sel = document.getSelection();
    if (range.current && sel) { sel.removeAllRanges(); sel.addRange(range.current); }
  };
  const cmd = (name: string, arg?: string) => { focusBack(); document.execCommand(name, false, arg); sync(); };
  const block = (tag: string) => cmd("formatBlock", `<${tag}>`);
  const link = () => {
    const url = window.prompt("Link address (https://…, /policies/… or /pages/… for a page on this store, or mailto:…)");
    if (!url) return;
    if (!/^(https:\/\/|\/(?!\/)|mailto:)/i.test(url.trim())) { window.alert("Links must start with https://, / or mailto:"); return; }
    cmd("createLink", url.trim());
  };
  const addImage = (url: string) => {
    focusBack();
    const tag = `<img src="${url.replace(/"/g, "&quot;")}" alt="">`;
    if (ed.current && !ed.current.contains(document.getSelection()?.anchorNode ?? null)) ed.current.insertAdjacentHTML("beforeend", `<p>${tag}</p>`);
    else document.execCommand("insertHTML", false, tag);
    sync();
  };
  const tidy = () => {
    const next = tidyHtml(cleanHtml(html));
    edit(next);
    if (ed.current && !raw) ed.current.innerHTML = next;
  };
  const onPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData("text/html");
    if (!pasted) return; // plain text pastes as it is
    e.preventDefault();
    document.execCommand("insertHTML", false, tidyHtml(cleanHtml(pasted)));
    sync();
  };

  const Tool = ({ label, title: tip, on }: { label: React.ReactNode; title: string; on: () => void }) => (
    <button type="button" title={tip} aria-label={tip} onMouseDown={(e) => e.preventDefault()} onClick={on}>{label}</button>
  );

  return (
    <form action={action} onSubmit={() => setDirty(false)}>
      <input type="hidden" name="handle" value={page.handle} />
      <input type="hidden" name="newHandle" value={isNew ? handle : ""} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="bodyHtml" value={html} />
      <input type="hidden" name="published" value={published ? "on" : ""} />
      <input type="hidden" name="showInFooter" value={inFooter ? "on" : ""} />
      <input type="hidden" name="seoTitle" value={seoTitle} />
      <input type="hidden" name="seoDescription" value={seoDescription} />

      <div className="jr-bar">
        <div>
          <h1>{isNew ? "New page" : "Edit page"}</h1>
          <span className="date">{words(body)} words{page.updated ? ` · last saved ${page.updated}` : ""}{dirty ? " · unsaved changes" : ""}</span>
        </div>
        <div className="jr-seg" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "write"} className={mode === "write" ? "on" : ""} onClick={() => { if (raw) setRaw(false); setMode("write"); }}>Write</button>
          <button type="button" role="tab" aria-selected={mode === "preview"} className={mode === "preview" ? "on" : ""} onClick={() => { if (!raw) sync(); setMode("preview"); }}>Preview</button>
        </div>
        <div className="jr-acts">
          {!isNew && (page.published
            ? <a className="btn alt" href={`${site}${path}`} target="_blank" rel="noopener">View live</a>
            : <a className="btn alt" href={`/admin/pages/edit/${page.handle}/preview`} target="_blank" rel="noopener" title="The saved version, as shoppers will see it. Only signed-in admins can open this link.">Preview link</a>)}
          <button className="btn" disabled={pending}>{pending ? "Saving…" : published ? (isNew ? "Publish page" : "Save and publish") : "Save draft"}</button>
        </div>
      </div>
      {saved && !dirty && <p className="off ok" role="status">Saved. {page.published ? "It shows on the store now." : "It's a draft, so it isn't on the store or in the footer yet."}</p>}
      {err && <p className="off" role="alert">{err}</p>}
      {leftovers(html) && <p className="off" role="status">This page still has text from Shopify&apos;s template, like “Shopify” or {"{{ shop_name }}"}. Replace it before customers read it.</p>}

      {mode === "write" ? (
        <div className="jr-grid">
          <div className="jr-main">
            <input className="jr-title" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} placeholder="Page title" aria-label="Title" />
            <div className="jr-tools" role="toolbar" aria-label="Formatting">
              <Tool label="Text" title="Normal paragraph" on={() => block("p")} />
              <Tool label="H2" title="Section heading" on={() => block("h2")} />
              <Tool label="H3" title="Small heading" on={() => block("h3")} />
              <span className="sep" />
              <Tool label={<b>B</b>} title="Bold" on={() => cmd("bold")} />
              <Tool label={<i>I</i>} title="Italic" on={() => cmd("italic")} />
              <Tool label="Link" title="Add a link" on={link} />
              <span className="sep" />
              <Tool label="• List" title="Bulleted list" on={() => cmd("insertUnorderedList")} />
              <Tool label="1. List" title="Numbered list" on={() => cmd("insertOrderedList")} />
              <Tool label="“ Quote" title="Quote" on={() => block("blockquote")} />
              <span className="sep" />
              <Tool label="Tidy spacing" title="Remove empty lines and stray formatting" on={tidy} />
              <button type="button" className={raw ? "on" : ""} onClick={() => { if (raw) setRaw(false); else { sync(); setRaw(true); } }}>{raw ? "Back to editor" : "HTML"}</button>
            </div>
            {raw
              ? <textarea className="jr-raw" value={html} onChange={(e) => edit(e.target.value)} spellCheck={false} aria-label="Page HTML" />
              : <div className="post jr-ed"><div ref={ed} className="post-body" contentEditable suppressContentEditableWarning onInput={sync} onBlur={sync} onPaste={onPaste} aria-label="Page text" role="textbox" aria-multiline="true" data-empty="Start writing…" /></div>}
            <details className="jr-img">
              <summary>Add a picture where the cursor is</summary>
              <ImageAdd folder="pages" label="Picture" onAdd={addImage} />
            </details>
          </div>
          <aside className="jr-side">
            {!policy && (
              <div className="panel">
                <h3>Publishing</h3>
                <label className="jr-switch"><input type="checkbox" checked={published} onChange={(e) => { setPublished(e.target.checked); setDirty(true); }} /> <span>{published ? "Published" : "Draft (hidden from the store)"}</span></label>
                <label className="jr-switch"><input type="checkbox" checked={inFooter} onChange={(e) => { setInFooter(e.target.checked); setDirty(true); }} /> <span>Show in the footer{published ? "" : " once published"}</span></label>
                <p className="date" style={{ margin: 0 }}>The footer order is set on the Store pages list.</p>
              </div>
            )}
            {isNew && (
              <div className="panel">
                <h3>Web address</h3>
                <input value={handle} onChange={(e) => { setHandleTouched(true); setNewHandle(slug(e.target.value)); setDirty(true); }} aria-label="Web address" />
                <span className="date" style={{ wordBreak: "break-all" }}>{site.replace(/^https:\/\//, "")}{shownPath}</span>
                <p className="date" style={{ margin: 0 }}>This can&apos;t be changed after the page is saved. If it ever moves, add a redirect under Pages → Redirects.</p>
              </div>
            )}
            <div className="panel">
              <h3>Search engines</h3>
              <div style={{ display: "grid", gap: 12 }}>
                <label className="sm">Search title<input value={seoTitle} maxLength={120} onChange={(e) => { setSeoTitle(e.target.value); setDirty(true); }} placeholder={title || "The page title"} /></label>
                <label className="sm">Search description<textarea rows={3} maxLength={320} value={seoDescription} onChange={(e) => { setSeoDescription(e.target.value); setDirty(true); }} placeholder="Empty uses the start of the page" /></label>
                <span className="date">{seoDescription.length}/160 characters show in Google.</span>
              </div>
            </div>
            <div className="panel">
              <h3>Live delivery rates</h3>
              <p className="date" style={{ margin: 0 }}>Type <code>[[delivery-rates]]</code> on a line of its own to show a table of each country&apos;s delivery fee, free delivery amount, delivery days and cash on delivery, always up to date with Serviceability.</p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="jr-prev">
          <div className="jr-seg sm">
            <button type="button" className={device === "desktop" ? "on" : ""} onClick={() => setDevice("desktop")}>Desktop</button>
            <button type="button" className={device === "phone" ? "on" : ""} onClick={() => setDevice("phone")}>Phone</button>
          </div>
          <div className={`jr-frame ${device}`}>
            <div className="jr-url">{site.replace(/^https:\/\//, "")}{shownPath}</div>
            <div className="jr-page">
              <article className="post">
                <h1>{title || "Page title"}</h1>
                {path.startsWith("/policies/") && <p className="date">Last updated {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>}
                {body ? <div className="post-body" dangerouslySetInnerHTML={{ __html: body }} /> : <p className="date">Nothing written yet.</p>}
              </article>
            </div>
          </div>
        </div>
      )}
      {deletable && (
        <div className="jr-del">
          <button type="submit" formAction={deletePageAction} formNoValidate className="link" style={{ color: "#b42318" }}
            onClick={(e) => { if (!window.confirm("Delete this page? This can't be undone.")) e.preventDefault(); else setDirty(false); }}>Delete this page</button>
        </div>
      )}
    </form>
  );
}
