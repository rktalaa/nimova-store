import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { hashCode, newCode } from "@/lib/auth";
import { loginCodeEmail, sendEmail } from "@/lib/email";

export async function POST(req: Request) {
  const parsed = z.object({ email: z.string().email().max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();

  // At most 5 codes per email in 15 minutes.
  const recent = await db().select({ id: t.loginCodes.id }).from(t.loginCodes)
    .where(and(eq(t.loginCodes.email, email), gt(t.loginCodes.expiresAt, new Date(Date.now() - 5 * 60_000))));
  if (recent.length >= 5) return NextResponse.json({ error: "Too many codes asked for. Try again in a few minutes." }, { status: 429 });

  const code = newCode();
  await db().insert(t.loginCodes).values({ email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + 10 * 60_000) });
  const { sent } = await sendEmail(await loginCodeEmail(email, code));
  // Test sites without an email key can show the code, so sign-in can be tried end to end.
  const show = !sent && process.env.SHOW_LOGIN_CODE === "true";
  return NextResponse.json({ ok: true, ...(show ? { testCode: code } : {}) });
}
