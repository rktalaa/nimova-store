"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { getSetting, setSetting } from "@/lib/settings";
import { logActivity } from "@/lib/activity";

const who = (r: { id: number; name?: string | null }) => `Review #${r.id}${r.name ? ` by ${r.name}` : ""}`;


async function load(form: FormData) {
  const id = Number(form.get("id"));
  const [r] = Number.isInteger(id) && id > 0 ? await db().select().from(t.reviews).where(eq(t.reviews.id, id)) : [];
  return r ?? null;
}
async function refresh(productId: number) {
  const [p] = await db().select({ handle: t.products.handle }).from(t.products).where(eq(t.products.id, productId));
  if (p) revalidatePath(`/products/${p.handle}`);
  revalidatePath("/collections/all");
}
const back = (form: FormData, msg: string) => {
  const to = String(form.get("back") ?? "/admin/reviews");
  const safe = to.startsWith("/admin/reviews") ? to : "/admin/reviews";
  redirect(`${safe}${safe.includes("?") ? "&" : "?"}done=${encodeURIComponent(msg)}#r${String(form.get("id") ?? "")}`);
};

export async function approveReviewAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const r = await load(form);
  if (r) {
    await db().update(t.reviews).set({ status: "approved", rejectReason: null, moderatedBy: me.name, moderatedAt: new Date() }).where(eq(t.reviews.id, r.id));
    await logActivity(me, { area: "reviews", action: "approved", entity: who(r), summary: `Approved ${who(r)}`, before: { status: r.status }, after: { status: "approved" } });
    await refresh(r.productId);
  }
  back(form, "Approved. It's live on the product page.");
}

export async function rejectReviewAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const r = await load(form);
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200) || "Doesn't follow the review guidelines";
  if (r) {
    await db().update(t.reviews).set({ status: "rejected", rejectReason: reason, moderatedBy: me.name, moderatedAt: new Date() }).where(eq(t.reviews.id, r.id));
    await logActivity(me, { area: "reviews", action: "rejected", entity: who(r), summary: `Rejected ${who(r)}: ${reason}`, before: { status: r.status }, after: { status: "rejected", reason } });
    await refresh(r.productId);
  }
  back(form, r?.status === "approved" ? "Taken down. It no longer shows on the site." : "Rejected. It won't show on the site.");
}

export async function replyReviewAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const r = await load(form);
  const reply = String(form.get("reply") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 2000);
  if (r) {
    await db().update(t.reviews).set({ reply: reply || null, repliedAt: reply ? new Date() : null }).where(eq(t.reviews.id, r.id));
    await logActivity(me, { area: "reviews", action: reply ? "replied" : "reply removed", entity: who(r), summary: `${reply ? "Replied to" : "Removed the reply on"} ${who(r)}`, before: { reply: r.reply }, after: { reply: reply || null } });
    await refresh(r.productId);
  }
  back(form, reply ? (r?.status === "approved" ? "Reply saved and shown under the review." : "Reply saved. It shows once the review is approved.") : "Reply removed.");
}

export async function removePhotoAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const r = await load(form);
  const url = String(form.get("url") ?? "");
  if (r) {
    await db().update(t.reviews).set({ photos: r.photos.filter((p) => p !== url) }).where(eq(t.reviews.id, r.id));
    await logActivity(me, { area: "reviews", action: "photo removed", entity: who(r), summary: `Removed a photo from ${who(r)}`, before: { photos: r.photos }, after: { photos: r.photos.filter((p) => p !== url) } });
    await refresh(r.productId);
  }
  back(form, "Photo removed from the review.");
}

export async function deleteReviewAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const r = await load(form);
  if (r) {
    await db().delete(t.reviews).where(eq(t.reviews.id, r.id));
    await logActivity(me, { area: "reviews", action: "deleted", entity: who(r), summary: `Deleted ${who(r)}`, before: r });
    await refresh(r.productId);
  }
  back(form, "Review deleted.");
}

export async function feedbackHandledAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const id = Number(form.get("orderId"));
  const handled = form.get("handled") === "1";
  if (Number.isInteger(id)) {
    await db().update(t.orderFeedback).set({ handled }).where(eq(t.orderFeedback.orderId, id));
    await logActivity(me, { area: "reviews", action: handled ? "handled" : "reopened", entity: `Order feedback #${id}`, summary: `Marked feedback on order #${id} as ${handled ? "handled" : "not handled"}` });
  }
  redirect(`/admin/reviews/feedback${form.get("show") ? `?show=${encodeURIComponent(String(form.get("show")))}` : ""}`);
}

export async function reviewSettingsAction(form: FormData) {
  const me = await requireAdmin("reviews");
  const on = form.get("emails") === "on";
  const days = Math.min(30, Math.max(1, Math.round(Number(form.get("days")) || 4)));
  const before = { emails: await getSetting("review_request_emails"), days: await getSetting("review_request_days") };
  if (on && !(await getSetting("review_request_emails"))) await setSetting("review_request_since", new Date().toISOString(), me.name);
  await setSetting("review_request_emails", on, me.name);
  await setSetting("review_request_days", days, me.name);
  await logActivity(me, { area: "settings", action: "edited", entity: "Review request emails", summary: `Changed review request emails: ${on ? `on, ${days} days after delivery` : "off"}`, before, after: { emails: on, days } });
  redirect("/admin/reviews/settings?saved=1");
}
