import { requireAdmin } from "@/lib/admin-auth";
import { emailHistory, emailReady } from "@/lib/email";
import { getSetting } from "@/lib/settings";
import { TEMPLATES, TEMPLATE_KEYS, wording } from "@/lib/email-templates";
import { EmailForm, ReplyToForm } from "./email-form";
import { settingRow } from "@/lib/settings";
import { draftCounts } from "@/lib/cart-reminders";
import { marketingEmailsAction } from "../email-actions";

export const metadata = { title: "Emails" };
export const dynamic = "force-dynamic";

const when = (d?: Date) => d ? d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

export default async function Emails({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const admin = await requireAdmin("emails");
  const { saved } = await searchParams;
  const [rows, replyTo, history] = await Promise.all([
    Promise.all(TEMPLATE_KEYS.map(async (key) => ({ key, w: await wording(key) }))),
    getSetting("email_reply_to"),
    emailHistory(100),
  ]);
  const label = (k: string | null) => (!k ? "Other" : k in TEMPLATES ? TEMPLATES[k as keyof typeof TEMPLATES].label : k.startsWith("test: ") ? `Test of ${TEMPLATES[k.slice(6) as keyof typeof TEMPLATES]?.label ?? k.slice(6)}` : k === "team_new_order" ? "Team: new order" : k === "team_reminder" ? "Team: orders open" : k);
  const STATUS: Record<string, string> = { sent: "Sent", failed: "Failed", not_sent: "Not sent" };
  const [welcomeOn, cartsOn, welcomeRow, cartsRow, drafts] = await Promise.all([
    getSetting("newsletter_welcome_emails"), getSetting("abandoned_checkout_emails"),
    settingRow("newsletter_welcome_emails"), settingRow("abandoned_checkout_emails"),
    draftCounts().catch(() => ({ waiting: 0, reminded: 0 })),
  ]);
  const changed = (r: Awaited<ReturnType<typeof settingRow>>) => (r ? ` · changed by ${r.updatedBy ?? "someone"} on ${when(r.updatedAt)}` : " · never switched on");
  const from = process.env.EMAIL_FROM ?? "Nimova <care@nimovababy.com>";
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Emails</h1>
      <p className="date">The wording of every email the store sends. Emails go from {from}{emailReady() ? "." : ". Email isn't connected yet, so nothing is sent until RESEND_API_KEY is added in Vercel."} Words in {"{braces}"} are filled in for each email. A test uses made-up order details and whatever is in the boxes, saved or not.</p>
      <ReplyToForm value={replyTo} from={from} />
      {saved && <p className="off ok" role="status">Saved.</p>}
      <div className="panel" id="automatic">
        <h3 style={{ marginTop: 0 }}>Automatic marketing emails</h3>
        <p className="date" style={{ marginTop: 0 }}>Both are off until you switch them on. Each email has an unsubscribe link, and anyone who unsubscribes gets neither again (order emails still go). Their wording is below, as &quot;Newsletter welcome&quot; and &quot;Cart reminder&quot;.</p>
        <form action={marketingEmailsAction} className="rv-set">
          <label className="jr-switch"><input type="checkbox" name="welcome" defaultChecked={welcomeOn} /> Send a welcome email to new newsletter sign-ups</label>
          <p className="date" style={{ margin: "0 0 8px" }}>Status: <b>{welcomeOn ? "On" : "Off"}</b>{changed(welcomeRow)}.</p>
          <label className="jr-switch"><input type="checkbox" name="carts" defaultChecked={cartsOn} /> Send one cart reminder when someone types their email at checkout but doesn&apos;t order within 2 hours</label>
          <p className="date" style={{ margin: "0 0 8px" }}>Status: <b>{cartsOn ? "On" : "Off"}</b>{changed(cartsRow)}. While it&apos;s on, checkout keeps the email and cart for up to 30 days ({drafts.waiting} waiting, {drafts.reminded} reminded). Reminders go out with the hourly order alerts.</p>
          <button className="btn sm">Save</button>
        </form>
      </div>
      {rows.map(({ key, w }) => {
        const t = TEMPLATES[key];
        return <EmailForm key={key} t={{
          key, label: t.label, when: t.when, adds: t.adds, vars: [...t.vars], subject: w.subject, heading: w.heading, body: w.body,
          edited: w.edited, editedNote: w.edited ? `Edited${w.updatedBy ? ` by ${w.updatedBy}` : ""}${w.updatedAt ? ` on ${when(w.updatedAt)}` : ""}` : "",
          testTo: admin.email ?? "",
        }} />;
      })}
      <div className="panel" id="history">
        <h3 style={{ marginTop: 0 }}>Send history</h3>
        <p className="date" style={{ marginTop: 0 }}>The last 100 emails the store tried to send, newest first. Sent means the email service took it; it doesn&apos;t show whether it was opened.</p>
        {!history.length ? <p className="date" style={{ margin: 0 }}>Nothing sent yet.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>When</th><th>Email</th><th>To</th><th>Subject</th><th>Status</th></tr></thead>
              <tbody>{history.map((h) => (
                <tr key={h.id}><td style={{ whiteSpace: "nowrap" }}>{when(h.at)}</td><td>{label(h.template)}</td><td style={{ overflowWrap: "anywhere" }}>{h.to}</td><td>{h.subject}</td>
                  <td><span className={`st ${h.status === "sent" ? "delivered" : h.status === "failed" ? "cancelled" : ""}`}>{STATUS[h.status] ?? h.status}</span>{h.error && <><br /><span className="date">{h.error}</span></>}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
