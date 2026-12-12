import Link from "next/link";
import type { Metadata } from "next";
import { isAdmin } from "@/lib/admin-auth";
import { logout } from "./actions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | nimova admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const signedIn = await isAdmin();
  return (
    <div className="adm">
      <div className="adm-top"><div className="wrap">
        <Link className="logo" href="/admin/orders">nimova</Link>
        <span className="badge">Admin</span>
        {signedIn && <Link href="/admin/orders">Orders</Link>}
        <span className="sp" />
        <Link href="/">View store</Link>
        {signedIn && <form action={logout}><button className="link" style={{ color: "#fff" }}>Sign out</button></form>}
      </div></div>
      {children}
    </div>
  );
}
