/** Five stars filled to the rating, e.g. 4.3 fills four and a third. */
export function Stars({ value, size = 16, label }: { value: number; size?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={label ?? `${value.toFixed(1)} out of 5 stars`}>
      <span className="stars-bg" aria-hidden>★★★★★</span>
      <span className="stars-fg" aria-hidden style={{ width: `${pct}%` }}>★★★★★</span>
    </span>
  );
}
