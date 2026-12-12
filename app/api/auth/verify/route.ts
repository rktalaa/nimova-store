import { NextResponse } from "next/server";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { SESSION_COOKIE, hashCode, sessionCookieOptions, sessionValue } from "@/lib/auth";

export async function POST(req: Request) {
  const parsed = z.object({ email: z.string().email().max(200), code: z.string().regex(/^\d{6}$/) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();

  const [row] = await db().select().from(t.loginCodes)
    .where(and(eq(t.loginCodes.email, email), isNull(t.loginCodes.usedAt), gt(t.loginCodes.expiresAt, new Date())))
    .orderBy(desc(t.loginCodes.id)).limit(1);
  if (!row || row.attempts >= 5) return NextResponse.json({ error: "That code has expired. Ask for a new one." }, { status: 400 });
  if (row.codeHash !== hashCode(email, parsed.data.code)) {
    await db().update(t.loginCodes).set({ attempts: row.attempts + 1 }).where(eq(t.loginCodes.id, row.id));
    return NextResponse.json({ error: "That code isn't right." }, { status: 400 });
  }
  await db().update(t.loginCodes).set({ usedAt: new Date() }).where(eq(t.loginCodes.id, row.id));

  const [customer] = await db().insert(t.customers).values({ email })
    .onConflictDoUpdate({ target: t.customers.email, set: { email } }).returning({ id: t.customers.id });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, sessionValue(customer.id), sessionCookieOptions);
  return res;
}
