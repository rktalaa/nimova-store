"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { TeamError, addMember, completeSetup, resetMember, setMemberAccess, setMemberDisabled } from "@/lib/admin-team";

export type TeamResult = { error?: string; link?: string; who?: string; saved?: boolean } | null;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 200);
const areasOf = (f: FormData) => f.getAll("areas").map(String).slice(0, 20);

export async function addMemberAction(_: TeamResult, form: FormData): Promise<TeamResult> {
  await requireAdmin("users");
  try {
    const link = await addMember({ name: str(form, "name"), email: str(form, "email"), owner: form.get("owner") === "on", areas: areasOf(form) });
    revalidatePath("/admin/users");
    return { link, who: str(form, "name") };
  } catch (e) {
    if (e instanceof TeamError) return { error: e.message };
    throw e;
  }
}

export async function memberAction(_: TeamResult, form: FormData): Promise<TeamResult> {
  const me = await requireAdmin("users");
  const id = Number(form.get("id"));
  const action = str(form, "action");
  try {
    let link: string | undefined;
    if (action === "reset") link = await resetMember(id);
    else if (action === "disable") await setMemberDisabled(id, true, me.id);
    else if (action === "enable") await setMemberDisabled(id, false);
    else if (action === "access") { await setMemberAccess(id, form.get("owner") === "on", areasOf(form), me.id); revalidatePath("/admin/users"); return { saved: true }; }
    else return { error: "Unknown action." };
    revalidatePath("/admin/users");
    return link ? { link } : null;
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
