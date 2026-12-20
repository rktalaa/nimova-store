import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentCustomerId } from "@/lib/auth";
import { sendWelcome, subscribe, unsubscribe } from "@/lib/marketing";

/** The newsletter switch in My account, for the signed-in customer's own email only. */
export async function POST(req: Request) {
  const id = await currentCustomerId();
  if (!id) return NextResponse.redirect(new URL("/account/login", req.url), 303);
  const [me] = await db().select({ email: t.customers.email }).from(t.customers).where(eq(t.customers.id, id));
  if (!me) return NextResponse.redirect(new URL("/account/login", req.url), 303);
  const form = await req.formData().catch(() => null);
  const on = form?.get("subscribe") === "1";
  if (on) { if (await subscribe(me.email)) await sendWelcome(me.email); } else await unsubscribe(me.email);
  return NextResponse.redirect(new URL(`/account?prefs=${on ? "on" : "off"}#preferences`, req.url), 303);
}
