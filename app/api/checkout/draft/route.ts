import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, t } from "@/db";
import { getSetting } from "@/lib/settings";

const body = z.object({
  email: z.string().email().max(200),
  country: z.string().regex(/^[A-Z]{2}$/),
  firstName: z.string().max(80).optional(),
  items: z.array(z.object({ handle: z.string().min(1).max(200), quantity: z.number().int().min(1).max(20) })).min(1).max(30),
});

/**
 * Remembers a checkout that has an email typed in, so one reminder can go out if no order follows (lib/cart-reminders.ts).
 * Saves nothing while cart reminders are switched off under Emails. Placing the order removes the row.
 */
export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    if (!(await getSetting("abandoned_checkout_emails"))) return NextResponse.json({ ok: true });
    const { email, country, firstName, items } = p.data;
    const now = new Date();
    const name = firstName?.trim() || null;
    await db().insert(t.checkoutDrafts).values({ email: email.trim().toLowerCase(), country, firstName: name, items, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: t.checkoutDrafts.email,
        // A new visit after a reminder starts over, but only a month later, so nobody gets reminded every time.
        set: {
          country, items, updatedAt: now,
          firstName: name ? name : sql`${t.checkoutDrafts.firstName}`,
          remindedAt: sql`case when ${t.checkoutDrafts.remindedAt} < now() - interval '30 days' then null else ${t.checkoutDrafts.remindedAt} end`,
        },
      });
  } catch (e) {
    console.error("checkout draft not saved", e);
  }
  return NextResponse.json({ ok: true });
}
