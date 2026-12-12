"use client";
import { useState } from "react";
import { useCart } from "./cart";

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

export function Gallery({ images, title }: { images: { url: string; alt: string | null }[]; title: string }) {
  const [i, setI] = useState(0);
  const img = images[i];
  return (
    <div>
      <div className="ph">{img && <img src={img.url} alt={img.alt ?? title} />}</div>
      {images.length > 1 && (
        <div className="thumbs">{images.map((x, n) => (
          <button key={x.url} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={`Show photo ${n + 1}`}><img src={x.url} alt="" /></button>
        ))}</div>
      )}
    </div>
  );
}
