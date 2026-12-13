import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/team-alerts";
import { sendDueReviewRequests } from "@/lib/review-requests";

export const dynamic = "force-dynamic";

// Called every hour. It only emails the team about orders whose reminder is due, so extra calls send nothing more.
// It also sends due review request emails, but only while that switch is on under Reviews in the admin (off by default).
export async function GET() {
  let out: Record<string, unknown> = {};
  try {
    out = { ...(await sendDueReminders()) };
  } catch (e) {
    console.error("order reminders failed", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
  try {
    out = { ...out, ...(await sendDueReviewRequests()) };
  } catch (e) {
    console.error("review requests failed", e);
  }
  return NextResponse.json(out);
}
