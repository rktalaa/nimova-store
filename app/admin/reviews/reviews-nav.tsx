import Link from "next/link";

const ITEMS = [
  { key: "reviews", label: "Product reviews", href: "/admin/reviews" },
  { key: "feedback", label: "Order experience", href: "/admin/reviews/feedback" },
  { key: "settings", label: "Review requests", href: "/admin/reviews/settings" },
] as const;

export function ReviewsNav({ active, waiting }: { active: (typeof ITEMS)[number]["key"]; waiting?: number }) {
  return (
    <div className="pg-nav" role="tablist" aria-label="Reviews">
      {ITEMS.map((x) => (
        <Link key={x.key} role="tab" aria-selected={x.key === active} href={x.href} className={x.key === active ? "on" : undefined}>
          {x.label}{x.key === "reviews" && waiting ? <span className="rv-badge">{waiting}</span> : null}
        </Link>
      ))}
    </div>
  );
}
