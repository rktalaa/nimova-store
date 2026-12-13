import { redirect } from "next/navigation";
import { adminPassword, currentAdmin, homeFor } from "@/lib/admin-auth";
import { teamCount } from "@/lib/admin-team";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ ready?: string }> }) {
  const me = await currentAdmin();
  if (me) {
    const home = homeFor(me);
    if (home !== "/admin/login") redirect(home);
    return <div className="wrap" style={{ maxWidth: 440 }}><h1>No tabs yet</h1><p className="off">You&apos;re signed in, but no tabs are ticked for you. Ask the owner to give you access in Users.</p></div>;
  }
  const master = !!adminPassword();
  const open = master || (await teamCount()) > 0;
  const ready = (await searchParams).ready === "1";
  return (
    <div className="wrap" style={{ maxWidth: 440 }}>
      <h1>Admin sign-in</h1>
      {ready && <p className="off">Your password is saved. Sign in with your email and new password.</p>}
      {open
        ? <LoginForm master={master} />
        : <p className="off">Admin is locked until ADMIN_PASSWORD is set in Vercel (12 characters or more). Then redeploy.</p>}
    </div>
  );
}
