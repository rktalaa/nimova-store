import Link from "next/link";

const ITEMS = [
  { key: "blogs", label: "Blogs", href: "/admin/journal" },
  { key: "policies", label: "Policies", href: "/admin/pages/policies" },
  { key: "site", label: "Store pages", href: "/admin/pages/site" },
  { key: "redirects", label: "Redirects", href: "/admin/pages/redirects" },
] as const;

/** The tabs inside Pages: Blogs (the journal), Policies, Store pages and Redirects. */
export function PagesNav({ active }: { active: (typeof ITEMS)[number]["key"] }) {
  return (
    <div className="pg-nav" role="tablist" aria-label="Pages">
      {ITEMS.map((x) => <Link key={x.key} role="tab" aria-selected={x.key === active} href={x.href} className={x.key === active ? "on" : undefined}>{x.label}</Link>)}
    </div>
  );
}
