import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { writeActivity } from "@/db/activity";
import { GRANTABLE, areasFor, hashPassword, newToken, tokenHash } from "@/lib/admin-auth";
import { siteUrl } from "@/lib/site";

const SETUP_HOURS = 72;
export class TeamError extends Error {}

export async function teamList() {
  return db().select({
    id: t.adminUsers.id, name: t.adminUsers.name, email: t.adminUsers.email, role: t.adminUsers.role, areas: t.adminUsers.areas, disabled: t.adminUsers.disabled,
    hasPassword: t.adminUsers.passwordHash, setupExpiresAt: t.adminUsers.setupExpiresAt, lastSignInAt: t.adminUsers.lastSignInAt,
  }).from(t.adminUsers).orderBy(asc(t.adminUsers.name));
}

export async function teamCount() {
  return (await db().select({ id: t.adminUsers.id }).from(t.adminUsers)).length;
}

const memberSchema = z.object({
  name: z.string().trim().min(1, "Add a name").max(80),
  email: z.string().trim().toLowerCase().email("That email doesn't look right").max(200),
  owner: z.boolean(),
  areas: z.array(z.string()),
});
const cleanAreas = (a: string[]) => [...new Set(a.filter((x) => GRANTABLE.includes(x)))];

function setupLink(token: string) {
  const host = process.env.ADMIN_HOST;
  const base = host ? `https://${host}` : siteUrl();
  return `${base}/admin/setup?token=${token}`;
}
const fresh = () => {
  const token = newToken();
  return { token, setupTokenHash: tokenHash(token), setupExpiresAt: new Date(Date.now() + SETUP_HOURS * 3600_000) };
};

/** Adds a person with no password yet, and returns the one-time link they use to choose one. */
export async function addMember(input: { name: string; email: string; owner: boolean; areas: string[] }) {
  const r = memberSchema.safeParse(input);
  if (!r.success) throw new TeamError(r.error.issues[0].message);
  const areas = cleanAreas(r.data.areas);
  if (!r.data.owner && !areas.length) throw new TeamError("Tick at least one tab, or make them an owner.");
  const [clash] = await db().select({ id: t.adminUsers.id }).from(t.adminUsers).where(eq(t.adminUsers.email, r.data.email));
  if (clash) throw new TeamError("Someone with that email is already on the team.");
  const { token, ...hashes } = fresh();
  await db().insert(t.adminUsers).values({ name: r.data.name, email: r.data.email, role: r.data.owner ? "owner" : "member", areas: r.data.owner ? null : areas, ...hashes });
  return setupLink(token);
}

/** A new link: their old password and every signed-in browser stop working. */
export async function resetMember(id: number) {
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.id, id));
  if (!u) throw new TeamError("That person isn't on the team.");
  const { token, ...hashes } = fresh();
  await db().update(t.adminUsers).set({ ...hashes, passwordHash: null, sessionVersion: u.sessionVersion + 1 }).where(eq(t.adminUsers.id, id));
  return setupLink(token);
}

/** Sets who can open what. Owners see every tab, including Users. */
export async function setMemberAccess(id: number, owner: boolean, areas: string[], byId: number) {
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.id, id));
  if (!u) throw new TeamError("That person isn't on the team.");
  const clean = cleanAreas(areas);
  if (!owner && !clean.length) throw new TeamError("Tick at least one tab, or make them an owner.");
  if (!owner && u.role === "owner" && id === byId) throw new TeamError("You can't take owner access away from yourself.");
  const changed = owner !== (u.role === "owner") || JSON.stringify(clean.sort()) !== JSON.stringify(areasFor(u.role, u.areas).sort());
  if (!changed) return;
  await db().update(t.adminUsers).set({ role: owner ? "owner" : "member", areas: owner ? null : clean }).where(eq(t.adminUsers.id, id));
}

export async function setMemberDisabled(id: number, disabled: boolean, byId = -1) {
  if (disabled && id === byId) throw new TeamError("You can't turn yourself off.");
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.id, id));
  if (!u) throw new TeamError("That person isn't on the team.");
  await db().update(t.adminUsers).set({ disabled, sessionVersion: u.sessionVersion + 1 }).where(eq(t.adminUsers.id, id));
}

export async function memberForToken(token: string) {
  if (!token || token.length > 100) return null;
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.setupTokenHash, tokenHash(token)));
  if (!u || u.disabled || !u.setupExpiresAt || u.setupExpiresAt.getTime() < Date.now()) return null;
  return u;
}

/** Sets the password from a setup link; the link then stops working. */
export async function completeSetup(token: string, pw: string, again: string) {
  const u = await memberForToken(token);
  if (!u) throw new TeamError("This link has expired or was already used. Ask the owner for a new one.");
  if (pw.length < 12) throw new TeamError("Use at least 12 characters.");
  if (pw.length > 200) throw new TeamError("That password is too long.");
  if (pw !== again) throw new TeamError("The two passwords don't match.");
  await db().update(t.adminUsers)
    .set({ passwordHash: hashPassword(pw), setupTokenHash: null, setupExpiresAt: null, sessionVersion: u.sessionVersion + 1 })
    .where(eq(t.adminUsers.id, u.id));
  await writeActivity({ actorName: u.name, actorEmail: u.email, area: "team", action: "password set", entity: u.email, summary: "Set their admin password from the setup link" });
  return u.email;
}
