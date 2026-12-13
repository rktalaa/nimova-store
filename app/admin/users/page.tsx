import { ROLE_LABEL, requireAdmin, type Role } from "@/lib/admin-auth";
import { teamList } from "@/lib/admin-team";
import { AddMember, MemberRow } from "./team-forms";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

const when = (d: Date | null) => (d ? d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" }) : "Never");

export default async function Team() {
  await requireAdmin("team");
  const people = await teamList();
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Team</h1>
      <p className="date">Each person signs in with their own email and password. Add someone, then send them their setup link yourself; it works once, for 72 hours.</p>
      <div className="panel">
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <li key={r}>{ROLE_LABEL[r]}</li>)}
        </ul>
      </div>
      <div className="panel">
        {people.length === 0 ? <p style={{ margin: 0 }}>Nobody yet. Add your first teammate below.</p> : (
          <table>
            <thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
            <tbody>
              {people.map((p) => (
                <MemberRow key={p.id} p={{
                  id: p.id, name: p.name, email: p.email, role: p.role as Role, disabled: p.disabled,
                  status: p.disabled ? "Turned off" : p.hasPassword ? "Active" : p.setupExpiresAt && p.setupExpiresAt.getTime() > Date.now() ? "Waiting for setup" : "Link expired",
                  last: when(p.lastSignInAt),
                }} />
              ))}
            </tbody>
          </table>
        )}
      </div>
      <AddMember />
    </div>
  );
}
