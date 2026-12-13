import { NextResponse } from "next/server";
import { z } from "zod";
import { listCountries } from "@/lib/store";
import { findDiscount } from "@/lib/discounts";

const body = z.object({ code: z.string().max(40), country: z.string().length(2), email: z.string().email().max(200).optional().or(z.literal("")) });

/** Checks a code for the cart preview. Checkout checks it again on the server before taking the order. */
export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a discount code." }, { status: 400 });
  const country = (await listCountries()).find((c) => c.code === p.data.country && c.enabled);
  if (!country) return NextResponse.json({ error: "We don't deliver to that country yet." }, { status: 400 });
  const r = await findDiscount(p.data.code, { country: country.code, currency: country.currency, email: p.data.email || undefined });
  if ("error" in r) {
    await new Promise((res) => setTimeout(res, 400)); // slows down guessing
    return NextResponse.json({ error: r.error }, { status: 400 });
  }
  return NextResponse.json({ rule: r.rule });
}
