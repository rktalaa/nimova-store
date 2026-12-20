import { desc } from "drizzle-orm";
import { money } from "./money";
import { SAMPLE, fill, wording, type TemplateKey, type Wording } from "./email-templates";
import { siteUrl } from "@/lib/site";
import { db, t } from "@/db";
import { getSetting } from "./settings";

/** template names the kind of email, for the send history on the Emails page (it isn't sent). */
export type Mail = { to: string | string[]; subject: string; html: string; text: string; template?: string; headers?: Record<string, string> };

/** Records one send attempt for the Emails page. Never throws. Sign-in codes are blanked out of the subject. */
async function logSend(mail: Mail, status: "sent" | "failed" | "not_sent", error?: string) {
  try {
    const subject = (mail.template === "login_code" ? mail.subject.replace(/\d{4,}/g, "······") : mail.subject).slice(0, 300);
    await db().insert(t.emailLog).values({ to: [mail.to].flat().join(", ").slice(0, 1000), subject, template: mail.template ?? null, status, error: error?.slice(0, 500) ?? null });
  } catch (e) {
    console.error("email log failed", e);
  }
}

/** Sends through Resend when RESEND_API_KEY is set; otherwise prints to the server log. Replies go to the reply-to address set on the Emails page. */
export async function sendEmail(mail: Mail) {
  const { template: _template, ...out } = mail;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email not sent: no RESEND_API_KEY] to=${[mail.to].flat().join(",")} subject=${mail.subject}\n${mail.text}`);
    await logSend(mail, "not_sent", "No email key (RESEND_API_KEY) yet");
    return { sent: false };
  }
  const replyTo = await getSetting("email_reply_to").catch(() => "");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Nimova <care@nimovababy.com>", ...(replyTo ? { reply_to: replyTo } : {}), ...out }),
    });
    if (res.ok) { await logSend(mail, "sent"); return { sent: true }; }
    const why = (await res.text()).slice(0, 500);
    console.error("Resend failed", res.status, why);
    let message = "";
    try { message = String(JSON.parse(why).message ?? ""); } catch {}
    await logSend(mail, "failed", message || `Resend answered ${res.status}`);
    return { sent: false, error: message || `Resend answered ${res.status}` };
  } catch (e) {
    // The network call itself failed; report it like a refusal so callers carry on as before.
    console.error("Resend unreachable", e);
    await logSend(mail, "failed", "Couldn't reach the email service");
    return { sent: false, error: "Couldn't reach the email service" };
  }
}

/** The newest emails the store tried to send. */
export async function emailHistory(limit = 100) {
  return db().select().from(t.emailLog).orderBy(desc(t.emailLog.at), desc(t.emailLog.id)).limit(limit);
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function frame(title: string, inner: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Helvetica,Arial,sans-serif;color:#151515">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#121212;color:#fff;padding:18px 24px;font-size:24px">nimova</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;font-weight:600;margin:0 0 12px">${esc(title)}</h1>${inner}</td></tr>
<tr><td style="background:#f5e3d7;padding:16px 24px;font-size:12px;color:#555">Nimova baby essentials</td></tr>
</table></td></tr></table></body></html>`;
}

const button = (link: string, label: string) =>
  `<p style="margin:20px 0"><a href="${esc(link)}" style="display:inline-block;background:#151515;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">${esc(label)}</a></p>`;
/** Plain text typed in the admin becomes paragraphs: a blank line starts a new one, a single line break stays a line break. */
const paras = (s: string) => s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

type Extras = { before?: string; after?: string; textAfter?: string };
/** One email from its wording, the values for its {words}, and the parts the store adds itself. */
export function compose(to: string, w: Wording, vars: Record<string, string | null | undefined>, x: Extras = {}): Mail {
  const subject = fill(w.subject, vars).replace(/\s+/g, " ").trim();
  const heading = fill(w.heading, vars);
  const body = fill(w.body, vars);
  return { to, subject, html: frame(heading, `${x.before ?? ""}${paras(body)}${x.after ?? ""}`), text: `${heading}\n\n${body}${x.textAfter ? `\n\n${x.textAfter}` : ""}` };
}

export type OrderMail = {
  number: string; firstName: string; email: string; currency: string; total: number; subtotal: number;
  discount?: number; discountCode?: string | null;
  shipping: number; codFee: number; paymentLabel: string; eta: string; link: string;
  items: { title: string; quantity: number; unitPrice: number }[];
};

function orderTable(o: Pick<OrderMail, "items" | "currency" | "discount" | "discountCode" | "shipping" | "codFee" | "paymentLabel" | "total">) {
  const rows = o.items.map((i) =>
    `<tr><td style="padding:4px 0">${i.quantity} × ${esc(i.title)}</td><td align="right">${money(i.unitPrice * i.quantity, o.currency)}</td></tr>`).join("");
  const line = (label: string, v: number) => `<tr><td style="padding:4px 0;color:#555">${label}</td><td align="right">${money(v, o.currency)}</td></tr>`;
  return `<table width="100%" style="font-size:14px;margin:12px 0">${rows}${o.discount ? `<tr><td style="padding:4px 0;color:#555">Discount${o.discountCode ? ` (${esc(o.discountCode)})` : ""}</td><td align="right">−${money(o.discount, o.currency)}</td></tr>` : ""}${line("Delivery", o.shipping)}${o.codFee ? line("Cash on delivery fee", o.codFee) : ""}
<tr><td style="padding-top:8px;border-top:1px solid #eee;font-weight:600">Total (${esc(o.paymentLabel)})</td><td align="right" style="padding-top:8px;border-top:1px solid #eee;font-weight:600">${money(o.total, o.currency)}</td></tr></table>`;
}

export function orderConfirmedMail(o: OrderMail, w: Wording): Mail {
  const vars = { first_name: o.firstName, order_number: o.number, total: money(o.total, o.currency), payment: o.paymentLabel, arrives: o.eta };
  return compose(o.email, w, vars, {
    after: orderTable(o) + button(o.link, "View your order"),
    textAfter: `${o.items.map((i) => `${i.quantity} x ${i.title}`).join("\n")}\nTotal ${money(o.total, o.currency)} (${o.paymentLabel}).\n${o.link}`,
  });
}
export async function orderConfirmationEmail(o: OrderMail): Promise<Mail> {
  return { ...orderConfirmedMail(o, await wording("order_confirmed")), template: "order_confirmed" };
}

export function loginCodeMail(to: string, code: string, w: Wording): Mail {
  return compose(to, w, { code }, { before: `<p style="font-size:32px;letter-spacing:6px;margin:8px 0">${esc(code)}</p>`, textAfter: `Code: ${code}` });
}
export async function loginCodeEmail(to: string, code: string): Promise<Mail> {
  return { ...loginCodeMail(to, code, await wording("login_code")), template: "login_code" };
}

export const emailReady = () => !!process.env.RESEND_API_KEY;

export function teamInviteMail(to: string, name: string, link: string, w: Wording): Mail {
  return compose(to, w, { first_name: name.split(" ")[0] || "there" }, { after: button(link, "Set my password"), textAfter: link });
}
/** Invites a team member to set their password for the admin. */
export async function teamInviteEmail(to: string, name: string, link: string, again = false): Promise<Mail> {
  const m = teamInviteMail(to, name, link, await wording("team_invite"));
  return { ...(again ? { ...m, subject: `New link: ${m.subject}` } : m), template: "team_invite" };
}

export type UpdateKind = "shipped" | "delivered" | "cancelled" | "returned";
export type UpdateMail = {
  number: string; firstName: string; email: string; link: string;
  carrier?: string | null; trackingNumber?: string | null; trackingUrl?: string | null; paidByCard: boolean;
};
const KEY: Record<UpdateKind, TemplateKey> = { shipped: "order_shipped", delivered: "order_delivered", cancelled: "order_cancelled", returned: "order_returned" };

export function orderUpdateMail(kind: UpdateKind, o: UpdateMail, w: Wording): Mail {
  const refund = !o.paidByCard ? "" : kind === "returned" ? " Your refund goes back to the card you paid with." : " Your card payment will be refunded to the same card.";
  const track = kind === "shipped" && o.carrier
    ? `<p style="color:#555">Carrier: ${esc(o.carrier)}${o.trackingNumber ? `, tracking number ${esc(o.trackingNumber)}` : ""}.</p>${o.trackingUrl ? `<p><a href="${esc(o.trackingUrl)}">Track your parcel</a></p>` : ""}`
    : "";
  const trackText = kind === "shipped" && o.carrier ? `Carrier: ${o.carrier}${o.trackingNumber ? `, tracking ${o.trackingNumber}` : ""}.${o.trackingUrl ? ` Track it: ${o.trackingUrl}` : ""}\n` : "";
  return compose(o.email, w, { first_name: o.firstName, order_number: o.number, carrier: o.carrier, tracking_number: o.trackingNumber, refund_note: refund },
    { after: track + button(o.link, "View your order"), textAfter: `${trackText}${o.link}` });
}
/** Emails the buyer when their order moves to a stage they should hear about. */
export async function orderUpdateEmail(kind: UpdateKind, o: UpdateMail): Promise<Mail> {
  return { ...orderUpdateMail(kind, o, await wording(KEY[kind])), template: KEY[kind] };
}

export type ReviewRequestMail = { number: string; firstName: string; email: string; link: string; items: string[] };
export function reviewRequestMail(o: ReviewRequestMail, w: Wording): Mail {
  const list = o.items.length ? `<ul style="padding-left:18px">${o.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  return compose(o.email, w, { first_name: o.firstName, order_number: o.number }, { after: list + button(o.link, "Rate your order"), textAfter: `${o.items.join("\n")}\nRate your order: ${o.link}` });
}
export async function reviewRequestEmail(o: ReviewRequestMail): Promise<Mail> {
  return { ...reviewRequestMail(o, await wording("review_request")), template: "review_request" };
}

export type BackInStockMail = { email: string; product: string; link: string };
export function backInStockMail(o: BackInStockMail, w: Wording): Mail {
  return compose(o.email, w, { product: o.product }, { after: button(o.link, "Shop now"), textAfter: `Shop now: ${o.link}` });
}
/** Tells a shopper who asked that a sold-out product is back. */
export async function backInStockEmail(o: BackInStockMail): Promise<Mail> {
  return backInStockMail(o, await wording("back_in_stock"));
}

/** The small print under every marketing email. */
const unsubLine = (link: string) => `<p style="color:#888;font-size:12px;margin-top:24px">You get this because you signed up or started a checkout at nimovababy.com. <a href="${esc(link)}" style="color:#888">Unsubscribe</a></p>`;

export function welcomeMail(to: string, w: Wording, x: { shop: string; unsubscribe: string; headers?: Record<string, string> }): Mail {
  return { ...compose(to, w, {}, { after: button(x.shop, "Shop now") + unsubLine(x.unsubscribe), textAfter: `Shop now: ${x.shop}\n\nUnsubscribe: ${x.unsubscribe}` }), headers: x.headers };
}
export async function welcomeEmail(to: string, x: { shop: string; unsubscribe: string; headers?: Record<string, string> }): Promise<Mail> {
  return welcomeMail(to, await wording("newsletter_welcome"), x);
}

export type CartReminderMail = {
  email: string; firstName: string; link: string; unsubscribe: string; headers?: Record<string, string>;
  items: { title: string; quantity: number; image?: string | null }[];
};
export function cartReminderMail(o: CartReminderMail, w: Wording): Mail {
  const rows = o.items.map((i) => `<tr><td style="padding:6px 0;width:64px">${i.image ? `<img src="${esc(i.image)}" width="56" height="56" alt="" style="border-radius:8px;object-fit:cover">` : ""}</td><td style="padding:6px 8px">${i.quantity} × ${esc(i.title)}</td></tr>`).join("");
  const table = rows ? `<table cellpadding="0" cellspacing="0" style="font-size:14px;margin:12px 0">${rows}</table>` : "";
  return {
    ...compose(o.email, w, { first_name: o.firstName }, {
      after: table + button(o.link, "Back to your cart") + unsubLine(o.unsubscribe),
      textAfter: `${o.items.map((i) => `${i.quantity} x ${i.title}`).join("\n")}\nBack to your cart: ${o.link}\n\nUnsubscribe: ${o.unsubscribe}`,
    }),
    headers: o.headers,
  };
}
export async function cartReminderEmail(o: CartReminderMail): Promise<Mail> {
  return cartReminderMail(o, await wording("abandoned_checkout"));
}

/** A sample of any email, with made-up order details, for previews and tests in the admin. */
export function sampleMail(key: TemplateKey, to: string, w: Wording): Mail {
  const site = siteUrl();
  const order = {
    number: SAMPLE.order_number, firstName: SAMPLE.first_name, email: to, currency: "AED", total: 8900, subtotal: 6900, discount: 0, discountCode: null,
    shipping: 1500, codFee: 1000, paymentLabel: SAMPLE.payment, eta: SAMPLE.arrives, link: `${site}/account`,
    items: [{ title: "5-Piece Baby Weaning Set", quantity: 1, unitPrice: 6900 }],
  };
  const upd = { number: SAMPLE.order_number, firstName: SAMPLE.first_name, email: to, link: `${site}/account`, carrier: SAMPLE.carrier, trackingNumber: SAMPLE.tracking_number, trackingUrl: null, paidByCard: true };
  switch (key) {
    case "order_confirmed": return orderConfirmedMail(order, w);
    case "login_code": return loginCodeMail(to, SAMPLE.code, w);
    case "team_invite": return teamInviteMail(to, "Sara Ahmed", `${site}/admin`, w);
    case "order_shipped": return orderUpdateMail("shipped", upd, w);
    case "order_delivered": return orderUpdateMail("delivered", upd, w);
    case "order_cancelled": return orderUpdateMail("cancelled", upd, w);
    case "order_returned": return orderUpdateMail("returned", upd, w);
    case "back_in_stock": return backInStockMail({ email: to, product: SAMPLE.product, link: `${site}/products/mealtime-starter-set` }, w);
    case "newsletter_welcome": return welcomeMail(to, w, { shop: `${site}/collections/all`, unsubscribe: `${site}/unsubscribe` });
    case "abandoned_checkout": return cartReminderMail({ email: to, firstName: SAMPLE.first_name, link: `${site}/cart`, unsubscribe: `${site}/unsubscribe`, items: [{ title: "5-Piece Baby Weaning Set", quantity: 1 }] }, w);
    case "review_request": return reviewRequestMail({ number: SAMPLE.order_number, firstName: SAMPLE.first_name, email: to, link: `${site}/account`, items: ["5-Piece Baby Weaning Set"] }, w);
  }
}
