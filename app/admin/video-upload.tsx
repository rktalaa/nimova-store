"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";

/** Upload a video straight to the Blob store (large files skip the server), or paste a YouTube, Vimeo or MP4 link. */
export function VideoAdd({ onAdd, uploads }: { onAdd: (url: string) => void; uploads: boolean }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  async function send(file: File | undefined) {
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) return setErr("Videos must be under 200 MB. A YouTube or Vimeo link works for longer ones.");
    setErr(""); setBusy("Uploading… 0%");
    try {
      const name = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-80) || "video.mp4";
      const blob = await upload(`products/videos/${name}`, file, {
        access: "public", handleUploadUrl: "/admin/video-upload", multipart: file.size > 20 * 1024 * 1024,
        onUploadProgress: (p) => setBusy(`Uploading… ${Math.round(p.percentage)}%`),
      });
      onAdd(blob.url);
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message.replace(/^Vercel Blob: /, "") : "The upload didn't work. Try again.");
    }
    setBusy("");
  }
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {uploads && (
        <label className="sm">Add a video: upload an MP4, WebM or MOV (up to 200 MB)
          <input type="file" accept="video/mp4,video/webm,video/quicktime" disabled={!!busy} onChange={(e) => { send(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      )}
      <div style={{ display: "flex", gap: 6 }}>
        <input placeholder="or paste a YouTube, Vimeo or .mp4 link" value={link} onChange={(e) => setLink(e.target.value)} />
        <button type="button" className="btn alt sm" onClick={() => { if (link.trim()) { onAdd(link.trim()); setLink(""); } }}>Add</button>
      </div>
      {busy && <span className="date">{busy}</span>}
      {err && <span className="err">{err}</span>}
    </div>
  );
}
