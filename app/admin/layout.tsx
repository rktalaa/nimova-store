import Link from "next/link";
import type { Metadata } from "next";
import { TABS, can, currentAdmin } from "@/lib/admin-auth";
import { logout } from "./actions";
import { AdminTabs, Denied } from "./admin-tabs";

/** Admin pages always read fresh data. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | nimova admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await currentAdmin();
  const tabs = me ? TABS.filter((x) => can(me, x.area)).map(({ label, href }) => ({ label, href })) : [];
  return (
    <div className="adm">
      <div className="adm-top"><div className="wrap">
        <Link className="logo" href={tabs[0]?.href ?? "/admin/login"}>nimova</Link>
        <span className="badge">Admin</span>
        <span className="sp" />
        {me && <span style={{ opacity: 0.8, fontSize: 14 }}>{me.name}</span>}
        {!process.env.ADMIN_HOST && <Link href="/">View store</Link>}
        {me && <form action={logout}><button className="link" style={{ color: "#fff" }}>Sign out</button></form>}
      </div></div>
      {tabs.length > 0 && <AdminTabs tabs={tabs} />}
      <Denied />
      {children}
    </div>
  );
}
