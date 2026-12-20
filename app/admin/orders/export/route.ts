import { can, currentAdmin } from "@/lib/admin-auth";
import { STATUS_LABEL, ordersForExport } from "@/lib/admin-orders";
import { toCsv } from "@/lib/csv";
import { minorPerUnit } from "@/lib/money";
import { writeActivity } from "@/db/activity";

export const dynamic = "force-dynamic";

/** The order list as a CSV, with the same filters as the Orders page. One row per order. */
export async function GET(req: Request) {
  const me = await currentAdmin();
  if (!me || !can(me, "orders")) return new Response("Sign in at /admin first.", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const get = (k: string) => sp.get(k) ?? undefined;
  const list = await ordersForExport({ status: get("status"), q: get("q"), from: get("from"), to: get("to"), country: get("country"), pay: get("pay") });
  const major = (v: number, c: string) => v / minorPerUnit(c);
  const day = (d: Date) => d.toLocaleString("sv-SE", { timeZone: "Asia/Dubai" }).slice(0, 16);
  const header = ["order", "placed_dubai", "stage", "email", "first_name", "last_name", "phone", "line1", "line2", "city", "region", "postcode", "country",
    "currency", "subtotal", "discount", "discount_code", "delivery", "cod_fee", "total", "payment_method", "payment_status", "cash_collected_at",
    "warehouse", "carrier", "tracking_number", "items"];
  const rows = list.map((o) => {
    const a = o.shippingAddress;
    return [o.number, day(o.createdAt), STATUS_LABEL[o.status], o.email, a.firstName, a.lastName, a.phone, a.line1, a.line2 ?? "", a.city, a.region ?? "", a.postcode ?? "", o.country,
      o.currency, major(o.subtotal, o.currency), major(o.discount, o.currency), o.discountCode ?? "", major(o.shipping, o.currency), major(o.codFee, o.currency), major(o.total, o.currency),
      o.paymentMethod, o.paymentStatus, o.codCollectedAt ? day(o.codCollectedAt) : "", o.warehouseCode ?? "", o.carrier ?? "", o.trackingNumber ?? "",
      o.items.map((i) => `${i.quantity} x ${i.sku}`).join(" | ")];
  });
  await writeActivity({ actorName: me.name || "Owner", actorEmail: me.email || null, area: "orders", action: "exported", summary: `Downloaded ${rows.length} orders as CSV`, after: Object.fromEntries(sp) });
  return new Response(toCsv(header, rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="nimova-orders-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
