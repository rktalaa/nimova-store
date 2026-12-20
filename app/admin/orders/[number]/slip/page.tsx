import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { orderByNumber } from "@/lib/admin-orders";
import { money } from "@/lib/money";
import { seller } from "@/lib/seller";
import { Barcode } from "@/components/barcode";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Packing slip" };

export default async function Slip({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin();
  const o = await orderByNumber((await params).number);
  if (!o) notFound();
  const s = seller();
  const a = o.shippingAddress;
  const units = o.items.reduce((n, i) => n + i.quantity, 0);
  const cashDue = o.paymentMethod === "cod" && o.paymentStatus === "cod_due";
  return (<>
    <div className="noprint"><PrintButton /></div>
    <div className="docs pb">
      <div className="row"><div style={{ font: "400 28px var(--font-head)" }}>nimova</div><div style={{ textAlign: "right" }}><b>Packing slip</b><br />{o.number} · Warehouse {o.warehouseCode ?? "not set"}</div></div>
      <table>
        <thead><tr><th>Pick</th><th>SKU</th><th>Item</th><th style={{ textAlign: "right" }}>Qty</th></tr></thead>
        <tbody>{o.items.map((i) => <tr key={i.id}><td>☐</td><td>{i.sku}</td><td>{i.title}</td><td style={{ textAlign: "right" }}>{i.quantity}</td></tr>)}</tbody>
      </table>
      <p>{units} item{units === 1 ? "" : "s"} in total. Packed by: ____________</p>
      {o.isGift && <p style={{ border: "2px solid #111", padding: "6px 10px" }}><b>GIFT ORDER.</b> Don&apos;t put the invoice or any prices in the parcel.</p>}
      {o.giftNote && <div style={{ border: "1px dashed #111", padding: "10px 12px", margin: "12px 0" }}><b>Gift note to put in the parcel:</b><p style={{ whiteSpace: "pre-line", margin: "6px 0 0", fontSize: 16 }}>{o.giftNote}</p></div>}
      {o.deliveryNote && <p style={{ whiteSpace: "pre-line" }}><b>Delivery instructions:</b> {o.deliveryNote}</p>}
    </div>
    <div className="docs">
      <div className="label">
        <Barcode value={o.number} />
        <div><b>{o.number}</b>{o.carrier ? ` · ${o.carrier}${o.trackingNumber ? ` ${o.trackingNumber}` : ""}` : ""}</div>
        <div className="to"><b>To:</b> {a.firstName} {a.lastName}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}{a.region ? `, ${a.region}` : ""}{a.postcode ? ` ${a.postcode}` : ""}<br />{a.country} · {a.phone}</div>
        {o.deliveryNote && <div style={{ whiteSpace: "pre-line" }}><b>Courier note:</b> {o.deliveryNote}</div>}
        {cashDue ? <div className="cod">COLLECT {money(o.total, o.currency)} CASH</div> : <div><b>Prepaid.</b> Nothing to collect.</div>}
        <div className="date" style={{ whiteSpace: "pre-line" }}><b>From:</b> {s.name}{s.returnAddress ? `\n${s.returnAddress}` : ""}</div>
      </div>
    </div>
  </>);
}
