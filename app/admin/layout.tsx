import Link from "next/link";
import type { Metadata } from "next";
import { can, currentAdmin } from "@/lib/admin-auth";
import { logout } from "./actions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | nimova admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await currentAdmin();
  return (
    <div className="adm">
      <div className="adm-top"><div className="wrap">
        <Link className="logo" href="/admin/orders">nimova</Link>
        <span className="badge">Admin</span>
        {me && <Link href="/admin/orders">Orders</Link>}
        {me && can(me, "catalog") && <><Link href="/admin/products">Products</Link><Link href="/admin/content">Home page</Link><Link href="/admin/settings">Countries</Link></>}
        {me && can(me, "team") && <Link href="/admin/team">Team</Link>}
        <span className="sp" />
        {me && <span style={{ opacity: 0.8, fontSize: 14 }}>{me.name}</span>}
        {!process.env.ADMIN_HOST && <Link href="/">View store</Link>}
        {me && <form action={logout}><button className="link" style={{ color: "#fff" }}>Sign out</button></form>}
      </div></div>
      {children}
    </div>
  );
}
