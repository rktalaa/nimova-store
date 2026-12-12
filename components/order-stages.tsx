import { STAGES } from "@/lib/orders";

const LABEL: Record<string, string> = { placed: "Placed", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered" };

export function OrderStages({ status }: { status: string }) {
  if (status === "cancelled" || status === "returned") return <p className="off">This order was {status}.</p>;
  const at = STAGES.indexOf(status as (typeof STAGES)[number]);
  return <div className="steps">{STAGES.map((s, i) => <div key={s} className={i <= at ? "on" : ""}>{LABEL[s]}</div>)}</div>;
}
