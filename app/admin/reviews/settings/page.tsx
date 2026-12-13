import { requireAdmin } from "@/lib/admin-auth";
import { emailReady } from "@/lib/email";
import { getSetting, settingRow } from "@/lib/settings";
import { reviewSettingsAction } from "../../review-actions";
import { ReviewsNav } from "../reviews-nav";

export const metadata = { title: "Review requests" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function ReviewSettings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("reviews");
  const { saved } = await searchParams;
  const [on, days, row] = await Promise.all([getSetting("review_request_emails"), getSetting("review_request_days"), settingRow("review_request_emails")]);
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <div className="row"><h1>Reviews</h1></div>
      <ReviewsNav active="settings" />
      {saved && <p className="off ok" role="status">Saved.</p>}
      <div className="panel">
        <h2>Review request email</h2>
        <p>When this is on, each customer gets one email a few days after their order is marked delivered, asking them to rate the products and their delivery. It links straight to their review page. Nobody gets it twice, and orders delivered before it was switched on are left out.</p>
        <p className="date">Status: <b>{on ? "On" : "Off"}</b>{row ? ` · changed by ${row.updatedBy ?? "someone"} on ${when(row.updatedAt)}` : " · never switched on"}.{!emailReady() && " Email isn't connected, so nothing would be sent."} The wording is under Emails, as &quot;Review request&quot;, where you can send yourself a test.</p>
        <form action={reviewSettingsAction} className="rv-set">
          <label className="jr-switch"><input type="checkbox" name="emails" defaultChecked={on} /> Send review request emails to customers</label>
          <label className="sm" style={{ maxWidth: 260 }}>Days after delivery
            <input name="days" type="number" min={1} max={30} defaultValue={days} />
          </label>
          <button className="btn">Save</button>
        </form>
      </div>
    </div>
  );
}
