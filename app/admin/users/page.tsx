import { TABS, areasFor, requireAdmin } from "@/lib/admin-auth";
import { teamList } from "@/lib/admin-team";
import { AddMember, MemberRow } from "./team-forms";

export const metadata = { title: "Users" };
export const dynamic = "force-dynamic";

const when = (d: Date | null) => (d ? d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" }) : "Never");

export default async function Users() {
  const me = await requireAdmin("users");
  const people = await teamList();
  const tabs = TABS.filter((x, i) => x.area !== "users" && TABS.findIndex((y) => y.area === x.area) === i).map(({ area, label }) => ({ area, label: area === "cms" ? "CMS and Journal" : label }));
  return (
    <div className="wrap" style={{ maxWidth: 1100 }}>
      <h1>Users</h1>
      <p className="date">Each person signs in with their own email and password. Tick the tabs they can open; owners can open everything, including this Users tab. Add someone, then send them their setup link yourself. It works once, for 72 hours.</p>
      <div className="panel">
        {people.length === 0 ? <p style={{ margin: 0 }}>Nobody yet. Add your first teammate below.</p> : (
          <table>
            <thead><tr><th>Person</th><th>Access</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
            <tbody>
              {people.map((p) => (
                <MemberRow key={p.id} tabs={tabs} self={p.id === me.id} p={{
                  id: p.id, name: p.name, email: p.email, owner: p.role === "owner", areas: areasFor(p.role, p.areas), disabled: p.disabled,
                  status: p.disabled ? "Turned off" : p.hasPassword ? "Active" : p.setupExpiresAt && p.setupExpiresAt.getTime() > Date.now() ? "Waiting for setup" : "Link expired",
                  last: when(p.lastSignInAt),
                }} />
              ))}
            </tbody>
          </table>
        )}
      </div>
      <AddMember tabs={tabs} />
    </div>
  );
}
