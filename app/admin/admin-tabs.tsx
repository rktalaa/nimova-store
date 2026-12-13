"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

export function AdminTabs({ tabs }: { tabs: { label: string; href: string }[] }) {
  const path = usePathname();
  return (
    <nav className="adm-tabs"><div className="wrap">
      {tabs.map((x) => (
        <Link key={x.href} href={x.href} className={path === x.href || path.startsWith(x.href + "/") ? "on" : undefined}>{x.label}</Link>
      ))}
    </div></nav>
  );
}

function DeniedInner() {
  const sp = useSearchParams();
  if (sp.get("denied") !== "1") return null;
  return <div className="wrap"><p className="off" role="status">You don&apos;t have access to that tab. Ask the owner if you need it.</p></div>;
}
export function Denied() {
  return <Suspense fallback={null}><DeniedInner /></Suspense>;
}
