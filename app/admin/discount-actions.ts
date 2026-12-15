"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { DiscountError, saveDiscount } from "@/lib/discounts";
import { toMinor } from "@/lib/money";
import { discountSnapshot, logActivity } from "@/lib/activity";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);
const num = (s: string) => (s === "" || Number.isNaN(Number(s)) ? null : Number(s));
/** A date and time typed in the form is Dubai time. */
const dubai = (s: string) => (s ? new Date(`${s.length === 16 ? s : s.slice(0, 16)}:00+04:00`) : null);

export async function saveDiscountAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("discounts");
  const kind = str(form, "kind");
  const currency = str(form, "currency").toUpperCase();
  const cur = /^[A-Z]{3}$/.test(currency) ? currency : "AED";
  const value = num(str(form, "value"));
  const min = num(str(form, "minSubtotal"));
  const limit = num(str(form, "usageLimit"));
  const starts = dubai(str(form, "startsAt")), ends = dubai(str(form, "endsAt"));
  if ((starts && Number.isNaN(starts.getTime())) || (ends && Number.isNaN(ends.getTime()))) return "Check the start and end dates.";
  if (value != null && value < 0) return "The amount can't be negative.";
  const oldId = num(str(form, "id")) ?? undefined;
  const before = oldId ? await discountSnapshot({ id: oldId }) : undefined;
  try {
    const code = await saveDiscount({
      id: oldId,
      code: str(form, "code"),
      kind: kind as "percent",
      value: value == null ? 0 : kind === "fixed" ? toMinor(value, cur) : Math.round(value),
      currency,
      minSubtotal: min == null || min <= 0 ? null : toMinor(min, cur),
      countries: str(form, "countries").toUpperCase().split(/[\s,]+/).filter(Boolean),
      startsAt: starts, endsAt: ends,
      usageLimit: limit == null ? null : Math.round(limit),
      oncePerEmail: form.get("oncePerEmail") === "on",
      firstOrderOnly: form.get("firstOrderOnly") === "on",
      showOnSite: form.get("showOnSite") === "on",
      siteText: str(form, "siteText").slice(0, 120),
      active: form.get("active") === "on",
      note: str(form, "note"),
    });
    await logActivity(me, { area: "discounts", action: before ? "edited" : "added", entity: `Code ${code}`, summary: `${before ? "Edited" : "Added"} discount code ${code}`,
      before, after: await discountSnapshot({ code }) });
  } catch (e) {
    if (e instanceof z.ZodError) return e.issues.map((x) => x.message).join(" ");
    if (e instanceof DiscountError) return e.message;
    throw e;
  }
  revalidatePath("/admin/discounts");
  return "saved";
}
