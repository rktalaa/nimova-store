import { NextResponse } from "next/server";
import { z } from "zod";
import { sendWelcome, subscribe } from "@/lib/marketing";

export async function POST(req: Request) {
  const parsed = z.object({ email: z.string().email().max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  // Newly on the list (or back after unsubscribing): the welcome email goes out if it is switched on under Emails.
  if (await subscribe(parsed.data.email)) await sendWelcome(parsed.data.email);
  return NextResponse.json({ ok: true });
}
