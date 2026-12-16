import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentCustomerId } from "@/lib/auth";
import { reviewLinkFor } from "@/lib/reviews";

export const dynamic = "force-dynamic";

/** Whether the signed-in shopper can review a product. Product pages are cached for everyone, so they ask this from the browser. */
export async function GET(req: NextRequest) {
  const productId = Number(req.nextUrl.searchParams.get("product"));
  const none = { bought: false, signedIn: false };
  const reply = (body: object) => NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
  if (!Number.isInteger(productId) || productId <= 0) return reply(none);
  try {
    const id = await currentCustomerId();
    if (!id) return reply(none);
    const [me] = await db().select({ email: t.customers.email }).from(t.customers).where(eq(t.customers.id, id));
    if (!me) return reply(none);
    return reply({ ...(await reviewLinkFor(me.email, productId)), signedIn: true });
  } catch {
    return reply(none);
  }
}
