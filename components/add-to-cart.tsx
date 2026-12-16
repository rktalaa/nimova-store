"use client";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./cart";
import { videoEmbed } from "@/lib/video";
import { optimized } from "@/lib/img";

export function AddToCart({ handle, price }: { handle: string; price?: React.ReactNode }) {
  const { add } = useCart();
  const [q, setQ] = useState(1);
  const [added, setAdded] = useState(false);
  const [stuck, setStuck] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // On phones, once the main button scrolls away a bar with the price and button stays at the bottom.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const go = () => { add(handle, q); setAdded(true); setTimeout(() => setAdded(false), 2000); };
  return (
    <>
      <div ref={ref} className="atc">
        <div className="qty">
          <button type="button" aria-label="Less" onClick={() => setQ(Math.max(1, q - 1))}>−</button>
          <span aria-live="polite">{q}</span>
          <button type="button" aria-label="More" onClick={() => setQ(Math.min(20, q + 1))}>+</button>
        </div>
        <button className="btn" style={{ flex: 1 }} onClick={go}>
          {added ? "Added to cart" : "Add to cart"}
        </button>
      </div>
      <div className={stuck ? "atc-bar on" : "atc-bar"} aria-hidden={!stuck}>
        {price && <div className="atc-bar-p">{price}</div>}
        <button className="btn" tabIndex={stuck ? 0 : -1} onClick={go}>{added ? "Added to cart" : `Add to cart${q > 1 ? ` (${q})` : ""}`}</button>
      </div>
    </>
  );
}

export function Gallery({ images, videos = [], title }: { images: { url: string; alt: string | null }[]; videos?: string[]; title: string }) {
  const items = [...images.map((x) => ({ kind: "image" as const, url: x.url, alt: x.alt })), ...videos.map((url) => ({ kind: "video" as const, url, alt: null }))];
  const [i, setI] = useState(0);
  const x0 = useRef<number | null>(null);
  const it = items[i];
  const step = (d: number) => setI((n) => (n + d + items.length) % items.length);
  const embed = it?.kind === "video" ? videoEmbed(it.url) : null;
  return (
    <div>
      <div className="ph gal" onTouchStart={(e) => { x0.current = e.touches[0].clientX; }} onTouchEnd={(e) => {
        if (x0.current == null || items.length < 2) return;
        const dx = e.changedTouches[0].clientX - x0.current; x0.current = null;
        if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
      }}>
        {it?.kind === "image" && <img key={it.url} {...optimized(it.url, "(max-width: 820px) 100vw, 640px")} alt={it.alt ?? title} fetchPriority={i === 0 ? "high" : undefined} />}
        {items.length > 1 && <>
          <button type="button" className="gal-nav prev" aria-label="Previous photo" onClick={() => step(-1)}>‹</button>
          <button type="button" className="gal-nav next" aria-label="Next photo" onClick={() => step(1)}>›</button>
        </>}
        {it?.kind === "video" && (embed
          ? <iframe src={embed} title={`${title} video`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{ width: "100%", aspectRatio: "1", border: 0, display: "block" }} />
          : <video src={it.url} controls playsInline preload="metadata" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", background: "#000", display: "block" }} />)}
        {items.length > 1 && <div className="dots" aria-hidden>{items.map((_, n) => <span key={n} className={n === i ? "on" : ""} />)}</div>}
      </div>
      {items.length > 1 && (
        <div className="thumbs">{items.map((x, n) => (
          <button type="button" key={x.url + n} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={x.kind === "video" ? `Play video ${n - images.length + 1}` : `Show photo ${n + 1}`}>
            {x.kind === "image" ? <img {...optimized(x.url, "96px")} alt="" loading="lazy" /> : <span className="vthumb" aria-hidden>▶</span>}
          </button>
        ))}</div>
      )}
    </div>
  );
}
