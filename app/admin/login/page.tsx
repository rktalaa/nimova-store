import { redirect } from "next/navigation";
import { adminPassword, isAdmin } from "@/lib/admin-auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function AdminLogin() {
  if (await isAdmin()) redirect("/admin/orders");
  return (
    <div className="wrap" style={{ maxWidth: 440 }}>
      <h1>Admin sign-in</h1>
      {adminPassword()
        ? <LoginForm />
        : <p className="off">Admin is locked until ADMIN_PASSWORD is set in Vercel (12 characters or more). Then redeploy.</p>}
    </div>
  );
}
