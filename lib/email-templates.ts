import { eq } from "drizzle-orm";
import { db, t } from "@/db";

/**
 * The wording of every store email. The admin's Emails tab edits these; anything not edited uses the default here.
 * Words in {braces} are filled in for each email. The order table, buttons, tracking details and sign-in code
 * are added automatically, so the wording never has to carry them.
 */
export const TEMPLATES = {
  order_confirmed: {
    label: "Order confirmed",
    when: "Right after someone places an order (cash on delivery), or once their card payment goes through.",
    adds: "The items, totals and a View your order button are added below your text.",
    vars: ["first_name", "order_number", "total", "payment", "arrives"],
    subject: "Your Nimova order {order_number}",
    heading: "Order {order_number} is confirmed",
    body: "Hi {first_name}, thanks for shopping with Nimova. We're getting your order ready.\n\nArrives {arrives}.",
  },
  order_shipped: {
    label: "Order shipped",
    when: "When the team marks an order shipped.",
    adds: "The carrier, tracking number, tracking link and a View your order button are added below your text.",
    vars: ["first_name", "order_number", "carrier", "tracking_number"],
    subject: "Order {order_number} is on its way",
    heading: "Order {order_number} is on its way",
    body: "Hi {first_name}, your order has left our warehouse.",
  },
  order_delivered: {
    label: "Order delivered",
    when: "When the team marks an order delivered.",
    adds: "A View your order button is added below your text.",
    vars: ["first_name", "order_number"],
    subject: "Order {order_number} was delivered",
    heading: "Order {order_number} was delivered",
    body: "Hi {first_name}, your order was delivered. We hope your little one enjoys it.",
  },
  order_cancelled: {
    label: "Order cancelled",
    when: "When the team cancels an order.",
    adds: "A View your order button is added below your text. {refund_note} is only filled in for card orders.",
    vars: ["first_name", "order_number", "refund_note"],
    subject: "Order {order_number} was cancelled",
    heading: "Order {order_number} was cancelled",
    body: "Hi {first_name}, your order was cancelled.{refund_note} Reply to this email if you have any questions.",
  },
  order_returned: {
    label: "Return received",
    when: "When the team marks an order returned.",
    adds: "A View your order button is added below your text. {refund_note} is only filled in for card orders.",
    vars: ["first_name", "order_number", "refund_note"],
    subject: "We received your return for {order_number}",
    heading: "We received your return for {order_number}",
    body: "Hi {first_name}, we've received your return.{refund_note}",
  },
  review_request: {
    label: "Review request",
    when: "A few days after an order is delivered, only while review request emails are switched on under Reviews.",
    adds: "The products they bought and a Rate your order button are added below your text.",
    vars: ["first_name", "order_number"],
    subject: "How are you finding your Nimova order?",
    heading: "How was your order, {first_name}?",
    body: "Hi {first_name}, we hope your little one is enjoying their new things from order {order_number}.\n\nCould you take a minute to rate what you bought and tell us how the delivery went? Your review helps other parents choose, and helps us get better.",
  },
  back_in_stock: {
    label: "Back in stock",
    when: "When a sold-out product is back in stock for someone who asked to be told, only while back in stock emails are switched on under Inventory.",
    adds: "A Shop now button linking to the product is added below your text.",
    vars: ["product"],
    subject: "{product} is back in stock",
    heading: "It's back: {product}",
    body: "Good news: {product} is back in stock at Nimova.\n\nYou asked us to let you know, so here it is. We only send this once.",
  },
  newsletter_welcome: {
    label: "Newsletter welcome",
    when: "Right after someone signs up for the newsletter, only while welcome emails are switched on at the top of this page.",
    adds: "A Shop now button and an unsubscribe link are added below your text.",
    vars: [],
    subject: "Welcome to Nimova",
    heading: "Welcome to Nimova",
    body: "Thanks for signing up. We'll write when we have new products, restocks and feeding tips for your little one, and never more than we need to.",
  },
  abandoned_checkout: {
    label: "Cart reminder",
    when: "Once, about 2 hours after someone typed their email at checkout but didn't place the order, only while cart reminders are switched on at the top of this page.",
    adds: "The items left in the cart, a Back to your cart button and an unsubscribe link are added below your text.",
    vars: ["first_name"],
    subject: "You left something in your Nimova cart",
    heading: "Still thinking it over?",
    body: "Hi {first_name}, you started a checkout but didn't finish. Your cart is saved, so you can pick up where you left off.\n\nQuestions? Just reply to this email.",
  },
  login_code: {
    label: "Sign-in code",
    when: "When a shopper asks for a code to sign in to My account.",
    adds: "The code itself is shown in large type above your text.",
    vars: ["code"],
    subject: "Your Nimova sign-in code: {code}",
    heading: "Your sign-in code",
    body: "It works for 10 minutes. If you didn't ask for it, you can ignore this email.",
  },
  team_invite: {
    label: "Team invite",
    when: "When someone is added on the Users tab, or sent a new setup link.",
    adds: "A Set my password button is added below your text.",
    vars: ["first_name"],
    subject: "You're invited to the Nimova admin",
    heading: "Set your password",
    body: "Hi {first_name},\n\nYou've been added to the Nimova admin. Choose a password to sign in with this email address.\n\nThe link works once, for 72 hours. If you weren't expecting this, you can ignore this email.",
  },
} as const;

export type TemplateKey = keyof typeof TEMPLATES;
export type Wording = { subject: string; heading: string; body: string };
export const TEMPLATE_KEYS = Object.keys(TEMPLATES) as TemplateKey[];
export const isTemplateKey = (k: string): k is TemplateKey => k in TEMPLATES;

const defaults = (key: TemplateKey): Wording => {
  const d = TEMPLATES[key];
  return { subject: d.subject, heading: d.heading, body: d.body };
};

/** The saved wording, or the default when nobody has edited it (or the database can't be read). */
export async function wording(key: TemplateKey): Promise<Wording & { edited: boolean; updatedAt?: Date; updatedBy?: string | null }> {
  try {
    const [row] = await db().select().from(t.emailTemplates).where(eq(t.emailTemplates.key, key));
    if (row) return { subject: row.subject, heading: row.heading, body: row.body, edited: true, updatedAt: row.updatedAt, updatedBy: row.updatedBy };
  } catch (e) {
    console.error("email template read failed, using default", key, e);
  }
  return { ...defaults(key), edited: false };
}

export class TemplateError extends Error {}

/** Checks the wording only uses that email's {words}, so a typo can't send "{frist_name}" to a customer. */
export function checkWording(key: TemplateKey, w: Wording) {
  if (!w.subject.trim()) throw new TemplateError("The subject can't be empty.");
  if (!w.heading.trim()) throw new TemplateError("The heading can't be empty.");
  if (!w.body.trim()) throw new TemplateError("The message can't be empty.");
  if (w.subject.length > 200 || w.heading.length > 200) throw new TemplateError("Keep the subject and heading under 200 characters.");
  if (w.body.length > 5000) throw new TemplateError("Keep the message under 5,000 characters.");
  const allowed = new Set<string>(TEMPLATES[key].vars);
  const bad = [...`${w.subject} ${w.heading} ${w.body}`.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).filter((v) => !allowed.has(v));
  if (bad.length) throw new TemplateError(`This email can't fill in {${bad[0]}}. It can use: ${TEMPLATES[key].vars.map((v) => `{${v}}`).join(", ")}.`);
}

export async function saveWording(key: TemplateKey, w: Wording, by: string) {
  const clean = { subject: w.subject.trim(), heading: w.heading.trim(), body: w.body.replace(/\r\n/g, "\n").trim() };
  checkWording(key, clean);
  await db().insert(t.emailTemplates).values({ key, ...clean, updatedBy: by, updatedAt: new Date() })
    .onConflictDoUpdate({ target: t.emailTemplates.key, set: { ...clean, updatedBy: by, updatedAt: new Date() } });
}

export async function resetWording(key: TemplateKey) {
  await db().delete(t.emailTemplates).where(eq(t.emailTemplates.key, key));
}

/** Puts the values into {words}. A word with no value becomes empty. */
export const fill = (s: string, vars: Record<string, string | null | undefined>) =>
  s.replace(/\{([a-z_]+)\}/g, (_, k: string) => vars[k] ?? "");

/** Sample values for test emails and previews. */
export const SAMPLE: Record<string, string> = {
  first_name: "Sara", order_number: "NIM1234", total: "AED 89.00", payment: "Cash on delivery", arrives: "Mon 14 Dec to Tue 15 Dec",
  carrier: "Aramex", tracking_number: "AX123456789", refund_note: " Your card payment will be refunded to the same card.", code: "482913",
  product: "5-Piece Baby Weaning Set",
};
