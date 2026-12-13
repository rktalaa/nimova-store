"use server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { db, t } from "@/db";
import { displayName, reviewFlags, reviewableItems } from "@/lib/reviews";
import { UploadError, uploadImage } from "@/lib/upload";

export type ReviewResult = { ok: true; live: number; waiting: number; feedback: boolean } | { ok: false; error: string } | null;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const stars = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};
const text = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);

/** Saves a buyer's reviews and order feedback. Words or photos wait for the team; bare star ratings go live. */
export async function submitReviewAction(_: ReviewResult, form: FormData): Promise<ReviewResult> {
  const orderId = Number(form.get("orderId"));
  const token = String(form.get("t") ?? "");
  const data = Number.isInteger(orderId) && orderId > 0 ? await reviewableItems(orderId) : null;
  if (!data || !token || !same(token, data.order.publicToken)) return { ok: false, error: "This review link isn't valid. Use the link in your email or in My account." };
  const o = data.order;
  if (o.status !== "delivered") return { ok: false, error: "You can review your order once it has been delivered." };
  const name = text(form.get("name"), 40) || displayName(o.shippingAddress.firstName, o.shippingAddress.lastName);

  const toSave: (typeof t.reviews.$inferInsert)[] = [];
  for (const p of data.products) {
    if (p.review) continue;
    const rating = stars(form.get(`rating_${p.productId}`));
    const title = text(form.get(`title_${p.productId}`), 120);
    const body = text(form.get(`body_${p.productId}`), 4000);
    const files = form.getAll(`photos_${p.productId}`).filter((f): f is File => f instanceof File && f.size > 0);
    if (!rating) {
      if (title || body || files.length) return { ok: false, error: `Pick a star rating for ${p.title}.` };
      continue;
    }
    if (body && body.length < 10) return { ok: false, error: `Write a little more about ${p.title}, or leave the review box empty.` };
    if (files.length > 4) return { ok: false, error: "Add up to 4 photos per product." };
    const photos: string[] = [];
    for (const f of files) {
      try { photos.push(await uploadImage(f, "reviews")); } catch (e) {
        return { ok: false, error: e instanceof UploadError ? e.message : "A photo couldn't be uploaded. Try a smaller one." };
      }
    }
    const rec = String(form.get(`recommend_${p.productId}`) ?? "");
    const needsLook = !!(title || body || photos.length);
    toSave.push({
      productId: p.productId, orderId: o.id, customerId: o.customerId, email: o.email, name, country: o.country,
      rating, quality: stars(form.get(`quality_${p.productId}`)), value: stars(form.get(`value_${p.productId}`)),
      recommend: rec === "yes" ? true : rec === "no" ? false : null,
      title: title || null, body: body || null, photos, verified: true,
      status: needsLook ? "pending" : "approved", flags: reviewFlags(`${title}\n${body}`),
    });
  }

  const delivery = stars(form.get("delivery"));
  const shopping = stars(form.get("shopping"));
  const note = text(form.get("note"), 2000);
  const feedback = !data.feedback && !!(delivery || shopping || note);
  if (!toSave.length && !feedback) return { ok: false, error: "Pick at least one star rating before sending." };

  if (toSave.length) await db().insert(t.reviews).values(toSave).onConflictDoNothing();
  if (feedback) await db().insert(t.orderFeedback).values({ orderId: o.id, delivery, shopping, note: note || null }).onConflictDoNothing();
  // Reviews that went straight live show on their product pages now.
  for (const p of data.products) if (p.handle) revalidatePath(`/products/${p.handle}`);
  revalidatePath(`/review/${o.id}`);
  return { ok: true, live: toSave.filter((r) => r.status === "approved").length, waiting: toSave.filter((r) => r.status === "pending").length, feedback };
}
