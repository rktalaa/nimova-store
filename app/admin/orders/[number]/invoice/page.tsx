import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { orderByNumber } from "@/lib/admin-orders";
import { paymentLabel } from "@/lib/orders";
import { money } from "@/lib/money";
import { seller } from "@/lib/seller";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice" };

export default async function Invoice({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin();
  const o = await orderByNumber((await params).number);
  if (!o) notFound();
  const s = seller();
  const a = o.shippingAddress;
  const vat = s.vatRate > 0 ? Math.round((o.total * s.vatRate) / (100 + s.vatRate)) : 0;
  return (<>
    <div className="noprint"><PrintButton />{o.isGift && <p className="err" style={{ textAlign: "center" }}>Gift order: keep this invoice out of the parcel.</p>}</div>
    <div className="docs">
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div><div style={{ font: "400 30px var(--font-head)" }}>nimova</div><p style={{ whiteSpace: "pre-line", margin: "6px 0" }}>{s.name}{"\n"}{s.address}{s.trn ? `\nTRN ${s.trn}` : ""}</p></div>
        <div style={{ textAlign: "right" }}><h2 style={{ margin: 0 }}>{s.trn ? "Tax invoice" : "Invoice"}</h2><p style={{ margin: "6px 0" }}>{o.number}<br />{o.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" })}</p></div>
      </div>
      <p><b>Bill and ship to</b><br />{a.firstName} {a.lastName}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}{a.region ? `, ${a.region}` : ""}{a.postcode ? ` ${a.postcode}` : ""}, {a.country}<br />{a.phone} · {o.email}</p>
      <table>
        <thead><tr><th>Item</th><th>SKU</th><th style={{ textAlign: "right" }}>Qty</th><th style={{ textAlign: "right" }}>Unit</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
        <tbody>
          {o.items.map((i) => <tr key={i.id}><td>{i.title}</td><td>{i.sku}</td><td style={{ textAlign: "right" }}>{i.quantity}</td><td style={{ textAlign: "right" }}>{money(i.unitPrice, o.currency)}</td><td style={{ textAlign: "right" }}>{money(i.unitPrice * i.quantity, o.currency)}</td></tr>)}
          {o.discount > 0 && <tr><td colSpan={4}>Discount{o.discountCode ? ` (${o.discountCode})` : ""}</td><td style={{ textAlign: "right" }}>−{money(o.discount, o.currency)}</td></tr>}
          <tr><td colSpan={4}>Delivery</td><td style={{ textAlign: "right" }}>{money(o.shipping, o.currency)}</td></tr>
          {o.codFee > 0 && <tr><td colSpan={4}>Cash on delivery fee</td><td style={{ textAlign: "right" }}>{money(o.codFee, o.currency)}</td></tr>}
          <tr><td colSpan={4}><b>Total</b></td><td style={{ textAlign: "right" }}><b>{money(o.total, o.currency)}</b></td></tr>
          {vat > 0 && <tr><td colSpan={4}>Includes VAT at {s.vatRate}%</td><td style={{ textAlign: "right" }}>{money(vat, o.currency)}</td></tr>}
        </tbody>
      </table>
      <p>Payment: {paymentLabel(o)}{o.paymentStatus === "paid" ? " (paid)" : o.paymentStatus === "cod_due" ? " (due on delivery)" : ""}</p>
      <p className="date">Thank you for shopping with Nimova.</p>
    </div>
  </>);
}
