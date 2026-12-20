import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { orderByNumber } from "@/lib/admin-orders";
import { PrintButton } from "@/components/print-button";
import { SlipView } from "../slip-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Packing slips" };

/** Packing slips and labels for several orders, one after another, to print in one go. */
export default async function Slips({ searchParams }: { searchParams: Promise<{ n?: string | string[] }> }) {
  await requireAdmin();
  const raw = (await searchParams).n;
  const numbers = [...new Set([raw ?? []].flat().flatMap((v) => v.split(",")).map((v) => v.trim()).filter((v) => /^[A-Z0-9-]{3,40}$/.test(v)))].slice(0, 100);
  const orders = (await Promise.all(numbers.map((n) => orderByNumber(n)))).filter((o): o is NonNullable<typeof o> => !!o);
  return (<>
    <div className="noprint">{orders.length ? <PrintButton /> : null}<span>{orders.length ? `${orders.length} order${orders.length === 1 ? "" : "s"}` : <>No orders picked. <Link href="/admin/orders">Back to orders</Link></>}</span></div>
    {orders.map((o, i) => <SlipView key={o.id} o={o} last={i === orders.length - 1} />)}
  </>);
}
