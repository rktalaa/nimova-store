import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";

/** "NIM1004", "nim 1004", "#NIM1004" and "1004" all mean order NIM1004. */
const orderNumber = (raw: string) => {
  const digits = raw.trim().toUpperCase().replace(/^#/, "").replace(/\s+/g, "").replace(/^NIM/, "");
  return /^\d{1,9}$/.test(digits) ? `NIM${digits}` : null;
};

/**
 * Guest order lookup: email and order number together open the order page (with its private link).
 * Any mismatch gets the same answer after the same wait, so this never tells anyone whether an email has ordered.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const email = String(form?.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const number = orderNumber(String(form?.get("number") ?? "").slice(0, 40));
  let next = "/orders/lookup?nf=1";
  if (email && number) {
    const [o] = await db().select({ id: t.orders.id, token: t.orders.publicToken }).from(t.orders)
      .where(and(eq(t.orders.number, number), eq(t.orders.email, email)));
    if (o) next = `/orders/${o.id}?t=${o.token}`;
  }
  // The same short wait either way slows down guessing and keeps the timing alike.
  await new Promise((res) => setTimeout(res, 500));
  return NextResponse.redirect(new URL(next, req.url), 303);
}
