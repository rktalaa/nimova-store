import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/team-alerts";

export const dynamic = "force-dynamic";

// Called every hour. It only emails the team about orders whose reminder is due, so extra calls send nothing more.
export async function GET() {
  try {
    return NextResponse.json(await sendDueReminders());
  } catch (e) {
    console.error("order reminders failed", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
