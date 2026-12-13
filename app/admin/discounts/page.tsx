import { requireAdmin } from "@/lib/admin-auth";
import { listDiscounts } from "@/lib/discounts";
import { minorPerUnit } from "@/lib/money";
import { DiscountForm, type FormDiscount } from "./discount-form";

export const metadata = { title: "Discounts & coupons" };
export const dynamic = "force-dynamic";

/** Shows a stored time as Dubai time in a datetime-local box. */
const local = (d: Date | null) => (d ? new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 16) : "");

export default async function Discounts() {
  await requireAdmin("discounts");
  const list = await listDiscounts();
  const major = (v: number | null, c: string | null) => (v == null ? "" : String(v / minorPerUnit(c ?? "AED")));
  const now = Date.now();
  const state = (d: (typeof list)[number]) =>
    !d.active ? "Off" : d.endsAt && d.endsAt.getTime() <= now ? "Expired" : d.startsAt && d.startsAt.getTime() > now ? "Scheduled"
      : d.usageLimit != null && d.usedCount >= d.usageLimit ? "Used up" : "Live";
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Discounts & coupons</h1>
      <p className="date">Codes shoppers type at checkout. A percentage comes off the items; a fixed amount needs its currency and only works in countries that use it. Free delivery removes the delivery fee. Times are Dubai time. Card orders count a use once they&apos;re paid, cash orders when they&apos;re placed. When several codes are set to show in the offer strip, the newest live one for the shopper&apos;s country is shown.</p>
      {[...list, null].map((d) => (
        <DiscountForm key={d?.id ?? "new"} d={d ? {
          id: d.id, code: d.code, kind: d.kind as FormDiscount["kind"],
          value: d.kind === "fixed" ? major(d.value, d.currency) : d.kind === "percent" ? String(d.value) : "",
          currency: d.currency ?? "", minSubtotal: major(d.minSubtotal, d.currency), countries: d.countries.join(", "),
          startsAt: local(d.startsAt), endsAt: local(d.endsAt), usageLimit: d.usageLimit == null ? "" : String(d.usageLimit),
          oncePerEmail: d.oncePerEmail, firstOrderOnly: d.firstOrderOnly, showOnSite: d.showOnSite, siteText: d.siteText ?? "", active: d.active, note: d.note ?? "", used: d.usedCount, state: state(d),
        } : null} />
      ))}
    </div>
  );
}
