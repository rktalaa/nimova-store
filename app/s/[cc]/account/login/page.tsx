import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentCustomerId } from "@/lib/auth";
import { LoginForm } from "./login-form";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Login() {
  if (await currentCustomerId()) redirect("/account");
  return <div className="wrap"><article className="post" style={{ maxWidth: 460 }}><h1>Sign in</h1><p>No password needed. We email you a 6-digit code.</p><LoginForm /><p className="date" style={{ marginTop: 24 }}>Ordered without an account? <Link href="/orders/lookup">Find your order</Link> with your email and order number.</p></article></div>;
}
