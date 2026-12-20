import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { joinWaitlist } from "@/lib/back-in-stock";
import { currentCountry } from "@/lib/store";

/** A shopper asks to be emailed when a sold-out product is back. The country comes from their cookie. */
export async function POST(req: Request) {
  const parsed = z.object({ handle: z.string().min(1).max(120), email: z.string().trim().email().max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  const [p] = await db().select({ id: t.products.id }).from(t.products).where(and(eq(t.products.handle, parsed.data.handle), eq(t.products.status, "active")));
  if (!p) return NextResponse.json({ error: "That product isn't in the store." }, { status: 404 });
  const country = await currentCountry();
  await joinWaitlist(p.id, parsed.data.email, country.code);
  return NextResponse.json({ ok: true });
}
