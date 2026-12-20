import { and, desc, eq, ne } from "drizzle-orm";
import { db, t } from "@/db";
import type { Address } from "@/db/schema";

/** A signed-in customer's address book: the different addresses from their past orders, newest first. */
export async function savedAddresses(email: string, country?: string, limit = 6): Promise<Address[]> {
  const rows = await db().select({ a: t.orders.shippingAddress }).from(t.orders)
    .where(and(eq(t.orders.email, email.toLowerCase()), ne(t.orders.status, "pending_payment"), ...(country ? [eq(t.orders.country, country)] : [])))
    .orderBy(desc(t.orders.createdAt)).limit(50);
  const seen = new Set<string>();
  const out: Address[] = [];
  for (const { a } of rows) {
    const k = [a.firstName, a.lastName, a.line1, a.line2, a.city, a.region, a.postcode, a.country, a.phone].map((x) => (x ?? "").trim().toLowerCase()).join("|");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a);
    if (out.length >= limit) break;
  }
  return out;
}

export const oneLine = (a: Address) => [`${a.firstName} ${a.lastName}`.trim(), a.line1, a.line2, a.city, a.region].filter(Boolean).join(", ");
