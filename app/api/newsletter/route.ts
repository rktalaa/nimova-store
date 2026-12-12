import { NextResponse } from "next/server";
import { z } from "zod";
import { db, t } from "@/db";

export async function POST(req: Request) {
  const parsed = z.object({ email: z.string().email().max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  await db().insert(t.newsletter).values({ email: parsed.data.email.toLowerCase() }).onConflictDoNothing();
  return NextResponse.json({ ok: true });
}
