import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { ACTION_LABEL, NEXT, STATUS_LABEL, orderByNumber, orderNotes } from "@/lib/admin-orders";
import { phoneProblem } from "@/lib/address-rules";
import { paymentLabel } from "@/lib/orders";
import { arrivalWindow, money } from "@/lib/money";
import { OrderActions, OrderNotes, Shipment, ShipsFrom } from "./order-actions";
import { listWarehouses } from "@/lib/admin-stock";
import { allRoutes } from "@/lib/routes";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  return { title: (await params).number };
}

const when = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" });

export default async function AdminOrder({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin();
  const o = await orderByNumber((await params).number);
  if (!o) notFound();
  const a = o.shippingAddress;
  const next = NEXT[o.status].map((s) => ({ to: s, label: ACTION_LABEL[s] }));
  const open = ["pending_payment", "placed", "confirmed", "packed"].includes(o.status);
  const [whs, routes] = open ? await Promise.all([listWarehouses(), allRoutes()]) : [[], []];
  // Notes typed before internal and customer notes were split live on the timeline as "Note: …"; they were team only.
  const legacy = o.events.filter((e) => e.note?.startsWith("Note: ")).map((e) => {
    const [body, by] = e.note!.slice(6).split(/ · by (?=[^·]+$)/);
    return { id: -e.id, kind: "internal", body, by: by ?? "", at: e.createdAt };
  });
  const notes = [...legacy, ...(await orderNotes(o.id)).map((n) => ({ id: n.id, kind: n.kind, body: n.body, by: n.byName ?? n.byEmail ?? "", at: n.createdAt }))]
    .sort((x, y) => +x.at - +y.at).map((n) => ({ ...n, when: when(n.at) }));
  const phoneFlag = phoneProblem(o.country, a.phone);
  const whOptions = whs.filter((w) => w.active || w.code === o.warehouseCode).map((w) => {
    const r = routes.find((x) => x.country === o.country && x.warehouseCode === w.code);
    return { code: w.code, label: `${w.code}${w.name ? ` · ${w.name}` : ""}${r ? ` · ${r.tatMinDays}–${r.tatMaxDays} days` : ` · doesn't ship to ${o.country}`}` };
  });
  return (
    <div className="wrap">
      <p style={{ marginTop: 20 }}><Link href="/admin/orders">← Orders</Link></p>
      <div className="row" style={{ alignItems: "center" }}>
        <h1 style={{ margin: "8px 0" }}>{o.number} <span className={`st ${o.status}`} style={{ verticalAlign: "middle" }}>{STATUS_LABEL[o.status]}</span></h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="btn alt sm" href={`/admin/orders/${o.number}/invoice`} target="_blank">Invoice</Link>
          <Link className="btn alt sm" href={`/admin/orders/${o.number}/slip`} target="_blank">Packing slip and label</Link>
        </div>
      </div>
      <p className="date">Placed {when(o.createdAt)}{o.termsAcceptedAt ? " · Terms accepted" : ""} · {paymentLabel(o)} · Warehouse {o.warehouseCode ?? "not set"} · Due {arrivalWindow(o.tatMinDays ?? 1, o.tatMaxDays ?? 3, o.createdAt)}</p>
      <div className="adm-grid">
        <div>
          <div className="panel">
            <table>
              <thead><tr><th>Item</th><th>SKU</th><th className="num">Qty</th><th className="num">Price</th></tr></thead>
              <tbody>
                {o.items.map((i) => <tr key={i.id}><td>{i.title}</td><td>{i.sku}</td><td className="num">{i.quantity}</td><td className="num">{money(i.unitPrice * i.quantity, o.currency)}</td></tr>)}
                {o.discount > 0 && <tr><td colSpan={3}>Discount{o.discountCode ? ` (${o.discountCode})` : ""}</td><td className="num">−{money(o.discount, o.currency)}</td></tr>}
                <tr><td colSpan={3}>Delivery</td><td className="num">{o.shipping ? money(o.shipping, o.currency) : "Free"}</td></tr>
                {o.codFee > 0 && <tr><td colSpan={3}>Cash on delivery fee</td><td className="num">{money(o.codFee, o.currency)}</td></tr>}
                <tr><td colSpan={3}><b>Total</b></td><td className="num"><b>{money(o.total, o.currency)}</b></td></tr>
              </tbody>
            </table>
          </div>
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Timeline</h3>
            <ul className="tl">
              {[...o.events].reverse().filter((e) => !e.note?.startsWith("Note: ")).map((e) => <li key={e.id}><b>{STATUS_LABEL[e.status as keyof typeof STATUS_LABEL] ?? e.status}</b> · {when(e.createdAt)}{e.note ? ` · ${e.note}` : ""}</li>)}
            </ul>
          </div>
        </div>
        <div>
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Customer</h3>
            <p style={{ margin: 0 }}>{a.firstName} {a.lastName}<br />{o.email}<br />{a.phone}</p>
            {phoneFlag && <p className="adm-flag-line">{phoneFlag} Check it with the customer before it ships.</p>}
            <h3>Ship to</h3>
            <p style={{ margin: 0 }}>{a.line1}{a.line2 ? <>, {a.line2}</> : null}<br />{a.city}{a.region ? `, ${a.region}` : ""}{a.postcode ? ` ${a.postcode}` : ""}<br />{a.country}</p>
            {(o.deliveryNote || o.isGift || o.giftNote) && <>
              <h3>Notes from the buyer</h3>
              {o.deliveryNote && <p style={{ margin: "0 0 6px", whiteSpace: "pre-line" }}><b>Delivery instructions:</b> {o.deliveryNote}</p>}
              {o.isGift && <p style={{ margin: "0 0 6px" }}><b>Gift.</b> Leave the prices and invoice out of the parcel.</p>}
              {o.giftNote && <p style={{ margin: "0 0 6px", whiteSpace: "pre-line" }}><b>Gift note:</b> {o.giftNote}</p>}
            </>}
            {["shipped", "delivered", "returned"].includes(o.status) && <Shipment number={o.number} carrier={o.carrier ?? ""} trackingNumber={o.trackingNumber ?? ""} trackingUrl={o.trackingUrl ?? ""} />}
          </div>
          <OrderActions
            number={o.number}
            next={next}
            cashDue={o.paymentMethod === "cod" && o.paymentStatus === "cod_due" && o.status !== "cancelled"}
            paidByCard={o.paymentMethod === "stripe" && o.paymentStatus === "paid"}
          />
          <OrderNotes number={o.number} notes={notes.map(({ id, kind, body, by, when }) => ({ id, kind, body, by, when }))} />
          {open && <ShipsFrom number={o.number} current={o.warehouseCode ?? ""} options={whOptions} />}
        </div>
      </div>
    </div>
  );
}
