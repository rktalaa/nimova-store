import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { siteUrl } from "./site";
import { getSetting } from "./settings";
import { sendEmail, welcomeEmail } from "./email";

/**
 * Marketing emails (newsletter welcome, cart reminders) and the newsletter list.
 * Every marketing email carries an unsubscribe link signed with SESSION_SECRET, so nobody can unsubscribe someone else.
 */
const norm = (email: string) => email.trim().toLowerCase();

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters).");
  return s;
}
const sig = (email: string) => createHmac("sha256", key()).update(`unsubscribe.${norm(email)}`).digest("base64url").slice(0, 32);

export function unsubscribeToken(email: string) { return sig(email); }
export function validUnsubscribe(email: string, token: string) {
  const a = Buffer.from(sig(email)), b = Buffer.from(token || "");
  return a.length === b.length && timingSafeEqual(a, b);
}
/** The page that asks "Unsubscribe?" (a button, so link scanners in mail apps can't unsubscribe anyone). */
export const unsubscribePage = (email: string) => `${siteUrl()}/unsubscribe?e=${encodeURIComponent(norm(email))}&s=${unsubscribeToken(email)}`;
/** One-click address for mail apps (List-Unsubscribe-Post). */
export const unsubscribeApi = (email: string) => `${siteUrl()}/api/newsletter/unsubscribe?e=${encodeURIComponent(norm(email))}&s=${unsubscribeToken(email)}`;
export const unsubscribeHeaders = (email: string) => ({
  "List-Unsubscribe": `<${unsubscribeApi(email)}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});

/** True while this email gets the newsletter. */
export async function isSubscribed(email: string) {
  const [row] = await db().select().from(t.newsletter).where(eq(t.newsletter.email, norm(email)));
  return !!row && !row.unsubscribedAt;
}

/** True when this email asked for no marketing emails. */
export async function optedOut(email: string) {
  const [row] = await db().select({ u: t.newsletter.unsubscribedAt }).from(t.newsletter).where(eq(t.newsletter.email, norm(email)));
  return !!row?.u;
}

/** Adds the email to the list, or brings it back after an unsubscribe. Returns true when it is newly on the list. */
export async function subscribe(email: string) {
  const e = norm(email);
  const added = await db().insert(t.newsletter).values({ email: e }).onConflictDoNothing().returning({ email: t.newsletter.email });
  if (added.length) return true;
  const back = await db().update(t.newsletter).set({ unsubscribedAt: null }).where(and(eq(t.newsletter.email, e), isNotNull(t.newsletter.unsubscribedAt))).returning({ email: t.newsletter.email });
  return back.length > 0;
}

/** Marks the email as wanting no marketing emails, whether or not it was on the list. */
export async function unsubscribe(email: string) {
  const e = norm(email);
  await db().insert(t.newsletter).values({ email: e, unsubscribedAt: new Date() })
    .onConflictDoUpdate({ target: t.newsletter.email, set: { unsubscribedAt: new Date() } });
  // No point reminding them about a cart either.
  await db().delete(t.checkoutDrafts).where(eq(t.checkoutDrafts.email, e));
}

/** Notes that the welcome email went out, so nobody gets it twice. */
export async function markWelcomed(email: string) {
  await db().update(t.newsletter).set({ welcomedAt: new Date() }).where(and(eq(t.newsletter.email, norm(email)), isNull(t.newsletter.welcomedAt)));
}

/** The welcome email, once per address, only while it is switched on under Emails (off by default). Never throws. */
export async function sendWelcome(email: string) {
  try {
    if (!(await getSetting("newsletter_welcome_emails"))) return;
    const e = norm(email);
    const [row] = await db().select().from(t.newsletter).where(and(eq(t.newsletter.email, e), isNull(t.newsletter.welcomedAt), isNull(t.newsletter.unsubscribedAt)));
    if (!row) return;
    const r = await sendEmail(await welcomeEmail(e, { shop: `${siteUrl()}/collections/all`, unsubscribe: unsubscribePage(e), headers: unsubscribeHeaders(e) }));
    if (r.sent) await markWelcomed(e);
  } catch (err) {
    console.error("welcome email failed", err); // never stops the sign-up
  }
}
