"use client";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { cleanHtml, tidyHtml } from "@/lib/html";
import { ImageAdd } from "../../image-upload";
import { deletePostAction, savePostAction } from "../../journal-actions";

type Post = { id: number; title: string; handle: string; author: string; summary: string; coverUrl: string; bodyHtml: string; published: boolean; date: string; tags: string; seoTitle: string; seoDescription: string };

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
const longDate = (d: string) => (d ? new Date(`${d}T08:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

export function PostEditor({ post, saved, site, blog }: { post: Post; saved: boolean; site: string; blog: string }) {
  const [v, setV] = useState(post);
  const [handleTouched, setHandleTouched] = useState(!!post.handle);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [raw, setRaw] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [err, action, pending] = useActionState(savePostAction, null);
  const ed = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);

  const set = <K extends keyof Post>(k: K, val: Post[K]) => { setV((o) => ({ ...o, [k]: val })); setDirty(true); };
  const handle = handleTouched ? v.handle : slug(v.title);
  const body = useMemo(() => tidyHtml(cleanHtml(v.bodyHtml)), [v.bodyHtml]);

  // The editable area is filled from state only when it is (re)shown, so typing never jumps the cursor.
  useEffect(() => {
    if (mode === "write" && !raw && ed.current && ed.current.innerHTML !== v.bodyHtml) ed.current.innerHTML = v.bodyHtml;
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

  const sync = () => { if (ed.current) set("bodyHtml", ed.current.innerHTML); };
  const focusBack = () => {
    ed.current?.focus();
    const sel = document.getSelection();
    if (range.current && sel) { sel.removeAllRanges(); sel.addRange(range.current); }
  };
  const cmd = (name: string, arg?: string) => { focusBack(); document.execCommand(name, false, arg); sync(); };
  const block = (tag: string) => cmd("formatBlock", `<${tag}>`);
  const link = () => {
    const url = window.prompt("Link address (https://…, or /pages/… for a page on this store)");
    if (!url) return;
    if (!/^(https:\/\/|\/(?!\/)|mailto:)/i.test(url.trim())) { window.alert("Links must start with https://, / or mailto:"); return; }
    cmd("createLink", url.trim());
  };
  const addImage = (url: string) => {
    focusBack();
    if (ed.current && !ed.current.contains(document.getSelection()?.anchorNode ?? null)) ed.current.insertAdjacentHTML("beforeend", `<p><img src="${url.replace(/"/g, "&quot;")}" alt=""></p>`);
    else document.execCommand("insertHTML", false, `<img src="${url.replace(/"/g, "&quot;")}" alt="">`);
    sync();
  };
  const tidy = () => {
    const next = tidyHtml(cleanHtml(v.bodyHtml));
    set("bodyHtml", next);
    if (ed.current && !raw) ed.current.innerHTML = next;
  };
  const onPaste = (e: React.ClipboardEvent) => {
    const html = e.clipboardData.getData("text/html");
    if (!html) return; // plain text pastes as it is
    e.preventDefault();
    document.execCommand("insertHTML", false, tidyHtml(cleanHtml(html)));
    sync();
  };

  const Tool = ({ label, title, on }: { label: React.ReactNode; title: string; on: () => void }) => (
    <button type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={on}>{label}</button>
  );

  return (
    <form action={action} onSubmit={() => setDirty(false)}>
      {(["id", "title", "author", "summary", "coverUrl", "date", "tags", "seoTitle", "seoDescription"] as const).map((k) => <input key={k} type="hidden" name={k} value={String(v[k])} />)}
      <input type="hidden" name="handle" value={handle} />
      <input type="hidden" name="bodyHtml" value={v.bodyHtml} />
      <input type="hidden" name="published" value={v.published ? "on" : ""} />

      <div className="jr-bar">
        <div>
          <h1>{post.id ? "Edit post" : "New post"}</h1>
          <span className="date">{words(body)} words · about {Math.max(1, Math.round(words(body) / 220))} min read{dirty ? " · unsaved changes" : ""}</span>
        </div>
        <div className="jr-seg" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "write"} className={mode === "write" ? "on" : ""} onClick={() => setMode("write")}>Write</button>
          <button type="button" role="tab" aria-selected={mode === "preview"} className={mode === "preview" ? "on" : ""} onClick={() => setMode("preview")}>Preview</button>
        </div>
        <div className="jr-acts">
          {post.id > 0 && post.published && new Date(`${post.date}T08:00:00Z`) <= new Date()
            ? <a className="btn alt" href={`${site}/blogs/${blog}/${post.handle}`} target="_blank" rel="noopener">View live</a>
            : post.id > 0 && <a className="btn alt" href={`/admin/journal/${post.id}/preview`} target="_blank" rel="noopener" title="The saved version, as shoppers will see it. Only signed-in admins can open this link.">Preview link</a>}
          <button className="btn" disabled={pending}>{pending ? "Saving…" : v.published ? "Save and publish" : "Save draft"}</button>
        </div>
      </div>
      {saved && !dirty && <p className="off ok" role="status">Saved. {post.published ? "It shows on the store now." : "It's a draft, so only you can see it here."}</p>}
      {err && <p className="off" role="alert">{err}</p>}

      {mode === "write" ? (
        <div className="jr-grid">
          <div className="jr-main">
            <input className="jr-title" value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Post title" aria-label="Title" />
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
              ? <textarea className="jr-raw" value={v.bodyHtml} onChange={(e) => set("bodyHtml", e.target.value)} spellCheck={false} aria-label="Post HTML" />
              : <div className="post jr-ed"><div ref={ed} className="post-body" contentEditable suppressContentEditableWarning onInput={sync} onBlur={sync} onPaste={onPaste} aria-label="Post text" role="textbox" aria-multiline="true" data-empty="Start writing…" /></div>}
            <details className="jr-img">
              <summary>Add a picture where the cursor is</summary>
              <ImageAdd folder="journal" label="Picture" onAdd={addImage} />
            </details>
          </div>

          <aside className="jr-side">
            <div className="panel">
              <h3>Publishing</h3>
              <label className="jr-switch"><input type="checkbox" checked={v.published} onChange={(e) => set("published", e.target.checked)} /> <span>{v.published ? "Published" : "Draft (hidden from the store)"}</span></label>
              <label className="sm">Post date<input type="date" value={v.date} onChange={(e) => set("date", e.target.value)} /></label>
              <p className="date" style={{ margin: 0 }}>A date in the future keeps the post hidden until midday (UAE time) that day, then it goes live by itself within 5 minutes. Drafts and scheduled posts can be checked with the Preview link once saved.</p>
            </div>
            <div className="panel">
              <h3>Cover picture</h3>
              {v.coverUrl ? <div className="jr-cover"><img src={v.coverUrl} alt="" /><button type="button" className="link" onClick={() => set("coverUrl", "")}>Remove</button></div> : <p className="date" style={{ marginTop: 0 }}>Shows at the top of the post and on the journal list.</p>}
              <ImageAdd folder="journal" label={v.coverUrl ? "Replace" : "Cover"} onAdd={(u) => set("coverUrl", u)} />
            </div>
            <div className="panel">
              <h3>Details</h3>
              <div style={{ display: "grid", gap: 12 }}>
                <label className="sm">Author (shown as “By …” on the post)<input value={v.author} onChange={(e) => set("author", e.target.value)} placeholder="Optional" /></label>
                <label className="sm">Tags, separated by commas<input value={v.tags} onChange={(e) => set("tags", e.target.value)} placeholder="e.g. weaning, first foods" /></label>
                <label className="sm">Summary<textarea rows={3} value={v.summary} onChange={(e) => set("summary", e.target.value)} placeholder="One or two lines for the journal list and search results" /></label>
                <label className="sm">Web address<input value={handle} onChange={(e) => { setHandleTouched(true); set("handle", slug(e.target.value)); }} /></label>
                <span className="date" style={{ wordBreak: "break-all" }}>{site.replace(/^https:\/\//, "")}/blogs/{blog}/{handle || "…"}</span>
              </div>
            </div>
            <div className="panel">
              <h3>Search engines</h3>
              <div style={{ display: "grid", gap: 12 }}>
                <label className="sm">Search title<input value={v.seoTitle} maxLength={120} onChange={(e) => set("seoTitle", e.target.value)} placeholder={v.title || "The post title"} /></label>
                <label className="sm">Search description<textarea rows={3} maxLength={320} value={v.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} placeholder={v.summary || "The summary"} /></label>
                <span className="date">{(v.seoDescription || v.summary).length}/160 characters show in Google. Empty uses the title and summary.</span>
              </div>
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
            <div className="jr-url">{site.replace(/^https:\/\//, "")}/blogs/{blog}/{handle || "…"}</div>
            <div className="jr-page">
              <article className="post">
                <span className="date">← The Blogs</span>
                <h1 style={{ marginTop: 16 }}>{v.title || "Post title"}</h1>
                <p className="date">{v.published ? longDate(v.date) : "Draft"}{v.author ? ` · By ${v.author}` : ""}</p>
                {v.tags.trim() && <p className="post-tags">{v.tags.split(",").map((x) => x.trim()).filter(Boolean).map((x) => <a key={x}>{x}</a>)}</p>}
                {v.coverUrl && <img className="cov" src={v.coverUrl} alt="" />}
                {body ? <div className="post-body" dangerouslySetInnerHTML={{ __html: body }} /> : <p className="date">Nothing written yet.</p>}
                <div className="shop-post"><h2>Shop the post</h2><p className="date">Two products from the shop show here.</p></div>
              </article>
            </div>
          </div>
          <h3 className="jr-cap">On the journal list</h3>
          <div className="jr-card">
            <div className="card">
              <div className="ph" style={{ aspectRatio: "16/10" }}>{v.coverUrl && <img src={v.coverUrl} alt="" />}</div>
              <h3 style={{ fontSize: 20, fontFamily: "var(--font-head)" }}>{v.title || "Post title"}</h3>
              <span className="date">{v.published ? longDate(v.date) : "Draft"}</span>
              <p style={{ margin: "6px 0 0", color: "var(--mute)", fontSize: 15 }}>{v.summary}</p>
            </div>
          </div>
        </div>
      )}
      {post.id > 0 && (
        <div className="jr-del">
          <button type="submit" formAction={deletePostAction} formNoValidate className="link" style={{ color: "#b42318" }}
            onClick={(e) => { if (!window.confirm("Delete this post? This can't be undone.")) e.preventDefault(); else setDirty(false); }}>Delete this post</button>
        </div>
      )}
    </form>
  );
}
