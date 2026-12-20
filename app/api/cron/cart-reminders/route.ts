import { NextResponse } from "next/server";
import { sendDueCartReminders } from "@/lib/cart-reminders";

export const dynamic = "force-dynamic";

// The hourly order-alerts call already sends cart reminders; this does only that part, for a separate schedule
// if ever wanted. Each checkout gets one reminder at most, so extra calls send nothing more.
export async function GET() {
  try {
    return NextResponse.json(await sendDueCartReminders());
  } catch (e) {
    console.error("cart reminders failed", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
