"use client";
import { useState } from "react";
import { useCart } from "./cart";
import { videoEmbed } from "@/lib/video";

export function AddToCart({ handle }: { handle: string }) {
  const { add } = useCart();
  const [q, setQ] = useState(1);
  const [added, setAdded] = useState(false);
  return (
    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
      <div className="qty">
        <button type="button" aria-label="Less" onClick={() => setQ(Math.max(1, q - 1))}>−</button>
        <span aria-live="polite">{q}</span>
        <button type="button" aria-label="More" onClick={() => setQ(Math.min(20, q + 1))}>+</button>
      </div>
      <button className="btn" style={{ flex: 1 }} onClick={() => { add(handle, q); setAdded(true); setTimeout(() => setAdded(false), 2000); }}>
        {added ? "Added to cart" : "Add to cart"}
      </button>
    </div>
  );
}

export function Gallery({ images, videos = [], title }: { images: { url: string; alt: string | null }[]; videos?: string[]; title: string }) {
  const items = [...images.map((x) => ({ kind: "image" as const, url: x.url, alt: x.alt })), ...videos.map((url) => ({ kind: "video" as const, url, alt: null }))];
  const [i, setI] = useState(0);
  const it = items[i];
  const embed = it?.kind === "video" ? videoEmbed(it.url) : null;
  return (
    <div>
      <div className="ph gal">
        {it?.kind === "image" && <img src={it.url} alt={it.alt ?? title} />}
        {items.length > 1 && <>
          <button type="button" className="gal-nav prev" aria-label="Previous photo" onClick={() => setI((i - 1 + items.length) % items.length)}>‹</button>
          <button type="button" className="gal-nav next" aria-label="Next photo" onClick={() => setI((i + 1) % items.length)}>›</button>
        </>}
        {it?.kind === "video" && (embed
          ? <iframe src={embed} title={`${title} video`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{ width: "100%", aspectRatio: "1", border: 0, display: "block" }} />
          : <video src={it.url} controls playsInline preload="metadata" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", background: "#000", display: "block" }} />)}
      </div>
      {items.length > 1 && (
        <div className="thumbs">{items.map((x, n) => (
          <button type="button" key={x.url + n} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={x.kind === "video" ? `Play video ${n - images.length + 1}` : `Show photo ${n + 1}`}>
            {x.kind === "image" ? <img src={x.url} alt="" /> : <span className="vthumb" aria-hidden>▶</span>}
          </button>
        ))}</div>
      )}
    </div>
  );
}
