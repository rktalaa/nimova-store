import { money } from "./money";

type Mail = { to: string; subject: string; html: string; text: string };

/** Sends through Resend when RESEND_API_KEY is set; otherwise prints to the server log. */
export async function sendEmail(mail: Mail) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email not sent: no RESEND_API_KEY] to=${mail.to} subject=${mail.subject}\n${mail.text}`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Nimova <orders@nimovababy.com>", ...mail }),
  });
  if (!res.ok) console.error("Resend failed", res.status, await res.text());
  return { sent: res.ok };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function frame(title: string, inner: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Helvetica,Arial,sans-serif;color:#151515">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#121212;color:#fff;padding:18px 24px;font-size:24px">nimova</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;font-weight:600;margin:0 0 12px">${esc(title)}</h1>${inner}</td></tr>
<tr><td style="background:#f5e3d7;padding:16px 24px;font-size:12px;color:#555">Nimova baby essentials</td></tr>
</table></td></tr></table></body></html>`;
}

export type OrderMail = {
  number: string; firstName: string; email: string; currency: string; total: number; subtotal: number;
  discount?: number; discountCode?: string | null;
  shipping: number; codFee: number; paymentLabel: string; eta: string; link: string;
  items: { title: string; quantity: number; unitPrice: number }[];
};

export function orderConfirmationEmail(o: OrderMail): Mail {
  const rows = o.items.map((i) =>
    `<tr><td style="padding:4px 0">${i.quantity} × ${esc(i.title)}</td><td align="right">${money(i.unitPrice * i.quantity, o.currency)}</td></tr>`).join("");
  const line = (label: string, v: number) => `<tr><td style="padding:4px 0;color:#555">${label}</td><td align="right">${money(v, o.currency)}</td></tr>`;
  const html = frame(`Order ${o.number} is confirmed`, `
<p>Hi ${esc(o.firstName)}, thanks for shopping with Nimova. We're getting your order ready.</p>
<table width="100%" style="font-size:14px">${rows}${o.discount ? `<tr><td style="padding:4px 0;color:#555">Discount${o.discountCode ? ` (${esc(o.discountCode)})` : ""}</td><td align="right">−${money(o.discount, o.currency)}</td></tr>` : ""}${line("Delivery", o.shipping)}${o.codFee ? line("Cash on delivery fee", o.codFee) : ""}
<tr><td style="padding-top:8px;border-top:1px solid #eee;font-weight:600">Total (${esc(o.paymentLabel)})</td><td align="right" style="padding-top:8px;border-top:1px solid #eee;font-weight:600">${money(o.total, o.currency)}</td></tr></table>
<p style="color:#555">Arrives ${esc(o.eta)}.</p>
<p><a href="${esc(o.link)}" style="display:inline-block;background:#151515;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">View your order</a></p>`);
  const text = `Order ${o.number} is confirmed.\n${o.items.map((i) => `${i.quantity} x ${i.title}`).join("\n")}\nTotal ${money(o.total, o.currency)} (${o.paymentLabel}). Arrives ${o.eta}.\n${o.link}`;
  return { to: o.email, subject: `Your Nimova order ${o.number}`, html, text };
}

export function loginCodeEmail(to: string, code: string): Mail {
  return {
    to,
    subject: `Your Nimova sign-in code: ${code}`,
    html: frame("Your sign-in code", `<p style="font-size:32px;letter-spacing:6px;margin:8px 0">${code}</p><p style="color:#555">It works for 10 minutes. If you didn't ask for it, you can ignore this email.</p>`),
    text: `Your Nimova sign-in code is ${code}. It works for 10 minutes.`,
  };
}

export const emailReady = () => !!process.env.RESEND_API_KEY;

/** Invites a team member to set their password for the admin. */
export function teamInviteEmail(to: string, name: string, link: string, again = false): Mail {
  const first = name.split(" ")[0] || "there";
  const intro = again ? "Here's a new link to set your password for the Nimova admin." : "You've been added to the Nimova admin.";
  return {
    to,
    subject: again ? "Your new Nimova admin setup link" : "You're invited to the Nimova admin",
    html: frame("Set your password", `<p>Hi ${esc(first)},</p><p>${intro} Choose a password to sign in with this email address.</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#151515;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Set my password</a></p>
<p style="color:#555">The link works once, for 72 hours. If you weren't expecting this, you can ignore this email.</p>`),
    text: `Hi ${first},\n\n${intro} Choose a password here (works once, for 72 hours):\n${link}`,
  };
}

export type UpdateKind = "shipped" | "delivered" | "cancelled" | "returned";

/** Emails the buyer when their order moves to a stage they should hear about. */
export function orderUpdateEmail(kind: UpdateKind, o: {
  number: string; firstName: string; email: string; link: string;
  carrier?: string | null; trackingNumber?: string | null; trackingUrl?: string | null; paidByCard: boolean;
}): Mail {
  const track = o.carrier
    ? `<p>Carrier: ${esc(o.carrier)}${o.trackingNumber ? `, tracking number ${esc(o.trackingNumber)}` : ""}.</p>${o.trackingUrl ? `<p><a href="${esc(o.trackingUrl)}">Track your parcel</a></p>` : ""}`
    : "";
  const copy: Record<UpdateKind, { title: string; body: string; text: string }> = {
    shipped: { title: `Order ${o.number} is on its way`, body: `<p>Hi ${esc(o.firstName)}, your order has left our warehouse.</p>${track}`,
      text: `Your order ${o.number} is on its way.${o.carrier ? ` Carrier: ${o.carrier}${o.trackingNumber ? `, tracking ${o.trackingNumber}` : ""}.` : ""}${o.trackingUrl ? ` Track it: ${o.trackingUrl}` : ""}` },
    delivered: { title: `Order ${o.number} was delivered`, body: `<p>Hi ${esc(o.firstName)}, your order was delivered. We hope your little one enjoys it.</p>`,
      text: `Your order ${o.number} was delivered.` },
    cancelled: { title: `Order ${o.number} was cancelled`, body: `<p>Hi ${esc(o.firstName)}, your order was cancelled.${o.paidByCard ? " Your card payment will be refunded to the same card." : ""} Reply to this email if you have any questions.</p>`,
      text: `Your order ${o.number} was cancelled.${o.paidByCard ? " Your card payment will be refunded to the same card." : ""}` },
    returned: { title: `We received your return for ${o.number}`, body: `<p>Hi ${esc(o.firstName)}, we've received your return.${o.paidByCard ? " Your refund goes back to the card you paid with." : ""}</p>`,
      text: `We received your return for ${o.number}.` },
  };
  const c = copy[kind];
  const html = frame(c.title, `${c.body}<p><a href="${esc(o.link)}" style="display:inline-block;background:#151515;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">View your order</a></p>`);
  return { to: o.email, subject: c.title, html, text: `${c.text}\n${o.link}` };
}
