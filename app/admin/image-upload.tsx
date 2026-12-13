"use client";
import { useState } from "react";
import { uploadImageAction } from "./catalog-actions";

/** Upload a file to the Blob store, or paste a link. Calls onAdd with the image address. */
export function ImageAdd({ folder, onAdd, label = "Add image", multiple = false }: { folder: string; onAdd: (url: string) => void; label?: string; multiple?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  async function upload(files: File[]) {
    if (!files.length) return;
    setBusy(true); setErr("");
    for (const file of files) { // one at a time, in the order picked
      const fd = new FormData(); fd.set("file", file); fd.set("folder", folder);
      const r: { url?: string; error?: string } = await uploadImageAction(fd).catch(() => ({ error: "The upload didn't work. Try again." }));
      if (r.url) onAdd(r.url); else { setErr(`${file.name}: ${r.error ?? "The upload didn't work."}`); break; }
    }
    setBusy(false);
  }
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <label className="sm">{label}: upload {multiple ? "files (pick several at once)" : "a file"}
        <input type="file" multiple={multiple} accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy} onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
      <div style={{ display: "flex", gap: 6 }}>
        <input placeholder="or paste an image link (https://…)" value={link} onChange={(e) => setLink(e.target.value)} />
        <button type="button" className="btn alt sm" onClick={() => { if (link.trim()) { onAdd(link.trim()); setLink(""); } }}>Add</button>
      </div>
      {busy && <span className="date">Uploading…</span>}
      {err && <span className="err">{err}</span>}
    </div>
  );
}
