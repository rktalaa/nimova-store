import { and, asc, eq, isNull, lt, notInArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import type { DiscountRule } from "./discount-math";

export class DiscountError extends Error {}
export type Discount = typeof t.discounts.$inferSelect;

export const normCode = (s: string) => s.trim().toUpperCase().replace(/\s+/g, "");

/** Checks a code for a shopper. The minimum order is checked against the cart separately, with applyDiscount. */
export async function findDiscount(code: string, ctx: { country: string; currency: string; email?: string }): Promise<{ rule: DiscountRule; id: number } | { error: string }> {
  const c = normCode(code);
  if (!c || c.length > 40) return { error: "Enter a discount code." };
  const [d] = await db().select().from(t.discounts).where(eq(t.discounts.code, c));
  const nope = { error: "That code isn't valid." };
  if (!d || !d.active) return nope;
  const now = Date.now();
  if (d.startsAt && d.startsAt.getTime() > now) return { error: "That code isn't active yet." };
  if (d.endsAt && d.endsAt.getTime() <= now) return { error: "That code has expired." };
  if (d.countries.length && !d.countries.includes(ctx.country)) return { error: "That code can't be used for delivery to your country." };
  if ((d.kind === "fixed" || d.minSubtotal != null) && d.currency && d.currency !== ctx.currency) return { error: "That code can't be used for delivery to your country." };
  if (d.usageLimit != null && d.usedCount >= d.usageLimit) return { error: "That code has been fully used." };
  if (d.oncePerEmail && ctx.email) {
    const [used] = await db().select({ id: t.orders.id }).from(t.orders).where(and(
      eq(t.orders.email, ctx.email.toLowerCase()), eq(t.orders.discountCode, d.code), notInArray(t.orders.status, ["pending_payment", "cancelled"]),
    )).limit(1);
    if (used) return { error: "You've already used that code." };
  }
  return { id: d.id, rule: { code: d.code, kind: d.kind as DiscountRule["kind"], value: d.value, minSubtotal: d.minSubtotal } };
}

/** Counts one use. Fails if the code ran out in the meantime. */
export async function redeemDiscount(code: string) {
  const r = await db().update(t.discounts).set({ usedCount: sql`${t.discounts.usedCount} + 1` })
    .where(and(eq(t.discounts.code, code), or(isNull(t.discounts.usageLimit), lt(t.discounts.usedCount, t.discounts.usageLimit))))
    .returning({ id: t.discounts.id });
  return r.length > 0;
}

export async function listDiscounts() {
  return db().select().from(t.discounts).orderBy(asc(t.discounts.code));
}

const opt = (s: string) => s.trim() || null;
export const discountSchema = z.object({
  id: z.number().int().positive().optional(),
  code: z.string().transform(normCode).pipe(z.string().regex(/^[A-Z0-9_-]{3,40}$/, "Codes use 3 to 40 letters, numbers, dashes or underscores")),
  kind: z.enum(["percent", "fixed", "free_shipping"]),
  value: z.number().int().min(0),
  currency: z.string().trim().toUpperCase().regex(/^([A-Z]{3})?$/, "Currency is 3 letters, like AED").transform((v) => v || null),
  minSubtotal: z.number().int().min(0).nullable(),
  countries: z.array(z.string().regex(/^[A-Z]{2}$/, "Countries are 2-letter codes, like AE, separated by commas")).max(60),
  startsAt: z.date().nullable(),
  endsAt: z.date().nullable(),
  usageLimit: z.number().int().min(1, "A use limit must be at least 1").nullable(),
  oncePerEmail: z.boolean(),
  active: z.boolean(),
  note: z.string().max(300).transform(opt),
}).superRefine((d, ctx) => {
  if (d.kind === "percent" && (d.value < 1 || d.value > 100)) ctx.addIssue({ code: "custom", message: "A percentage is from 1 to 100." });
  if (d.kind === "fixed" && d.value < 1) ctx.addIssue({ code: "custom", message: "Add the amount to take off." });
  if ((d.kind === "fixed" || d.minSubtotal != null) && !d.currency) ctx.addIssue({ code: "custom", message: "Add the currency for the amount, like AED." });
  if (d.startsAt && d.endsAt && d.endsAt <= d.startsAt) ctx.addIssue({ code: "custom", message: "The end must be after the start." });
});

export async function saveDiscount(raw: z.input<typeof discountSchema>) {
  const d = discountSchema.parse(raw);
  const [clash] = await db().select({ id: t.discounts.id }).from(t.discounts).where(eq(t.discounts.code, d.code));
  if (clash && clash.id !== d.id) throw new DiscountError(`There's already a code ${d.code}.`);
  const { id, ...fields } = d;
  const value = d.kind === "free_shipping" ? 0 : fields.value;
  if (id) await db().update(t.discounts).set({ ...fields, value }).where(eq(t.discounts.id, id));
  else await db().insert(t.discounts).values({ ...fields, value });
  return d.code;
}
