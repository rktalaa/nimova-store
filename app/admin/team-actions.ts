"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { TeamError, addMember, completeSetup, resetMember, setMemberAccess, setMemberDisabled } from "@/lib/admin-team";
import { emailReady, sendEmail, teamInviteEmail } from "@/lib/email";
import { db, t } from "@/db";
import { eq } from "drizzle-orm";
import { logActivity } from "@/lib/activity";

async function member(id: number) {
  const [u] = await db().select({ name: t.adminUsers.name, email: t.adminUsers.email, role: t.adminUsers.role, areas: t.adminUsers.areas, disabled: t.adminUsers.disabled }).from(t.adminUsers).where(eq(t.adminUsers.id, id));
  return u;
}

export type TeamResult = { error?: string; link?: string; who?: string; saved?: boolean; emailedTo?: string } | null;

/** Emails the setup link. Shows it on screen only when email isn't set up or the send fails. */
async function deliver(email: string, name: string, link: string, again: boolean): Promise<TeamResult> {
  if (emailReady() && (await sendEmail(await teamInviteEmail(email, name, link, again)).catch(() => ({ sent: false }))).sent) return { emailedTo: email, who: name };
  return { link, who: name };
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 200);
const areasOf = (f: FormData) => f.getAll("areas").map(String).slice(0, 20);

export async function addMemberAction(_: TeamResult, form: FormData): Promise<TeamResult> {
  const me = await requireAdmin("users");
  try {
    const link = await addMember({ name: str(form, "name"), email: str(form, "email"), owner: form.get("owner") === "on", areas: areasOf(form) });
    await logActivity(me, { area: "team", action: "added", entity: str(form, "email").toLowerCase(), summary: `Invited ${str(form, "name")} (${str(form, "email").toLowerCase()}) to the admin`,
      after: { owner: form.get("owner") === "on", areas: areasOf(form) } });
    revalidatePath("/admin/users");
    return deliver(str(form, "email").toLowerCase(), str(form, "name"), link, false);
  } catch (e) {
    if (e instanceof TeamError) return { error: e.message };
    throw e;
  }
}

export async function memberAction(_: TeamResult, form: FormData): Promise<TeamResult> {
  const me = await requireAdmin("users");
  const id = Number(form.get("id"));
  const action = str(form, "action");
  const before = await member(id);
  const done = async (what: string, verb: string) => {
    if (before) await logActivity(me, { area: "team", action: verb, entity: before.email, summary: `${what} ${before.name} (${before.email})`, before, after: await member(id) });
  };
  try {
    if (action === "reset") {
      const link = await resetMember(id);
      const [u] = await db().select({ name: t.adminUsers.name, email: t.adminUsers.email }).from(t.adminUsers).where(eq(t.adminUsers.id, id));
      await done("Sent a new password link to", "reset");
      revalidatePath("/admin/users");
      return deliver(u.email, u.name, link, true);
    } else if (action === "disable") { await setMemberDisabled(id, true, me.id); await done("Turned off", "disabled"); }
    else if (action === "enable") { await setMemberDisabled(id, false); await done("Turned back on", "enabled"); }
    else if (action === "access") { await setMemberAccess(id, form.get("owner") === "on", areasOf(form), me.id); await done("Changed access for", "edited"); revalidatePath("/admin/users"); return { saved: true }; }
    else return { error: "Unknown action." };
    revalidatePath("/admin/users");
    return null;
  } catch (e) {
    if (e instanceof TeamError) return { error: e.message };
    throw e;
  }
}

export async function setupAction(_: string | null, form: FormData): Promise<string | null> {
  try {
    await completeSetup(str(form, "token"), String(form.get("password") ?? ""), String(form.get("again") ?? ""));
  } catch (e) {
    if (e instanceof TeamError) return e.message;
    throw e;
  }
  redirect("/admin/login?ready=1");
}
