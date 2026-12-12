import { NextResponse } from "next/server";
import { z } from "zod";
import { COUNTRY_COOKIE, listCountries } from "@/lib/store";

export async function POST(req: Request) {
  const parsed = z.object({ country: z.string().length(2) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad country" }, { status: 400 });
  const known = (await listCountries()).some((c) => c.code === parsed.data.country);
  if (!known) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COUNTRY_COOKIE, parsed.data.country, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}
