import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { orderByNumber } from "@/lib/admin-orders";
import { PrintButton } from "@/components/print-button";
import { SlipView } from "../../slip-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Packing slip" };

export default async function Slip({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin();
  const o = await orderByNumber((await params).number);
  if (!o) notFound();
  return (<>
    <div className="noprint"><PrintButton /></div>
    <SlipView o={o} />
  </>);
}
