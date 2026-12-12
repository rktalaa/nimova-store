"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, type Role } from "@/lib/admin-auth";
import { TeamError, addMember, completeSetup, resetMember, setMemberDisabled, setMemberRole } from "@/lib/admin-team";

export type TeamResult = { error?: string; link?: string; who?: string } | null;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 200);

export async function addMemberAction(_: TeamResult, form: FormData): Promise<TeamResult> {
  await requireAdmin("team");
  try {
    const link = await addMember({ name: str(form, "name"), email: str(form, "email"), role: str(form, "role") });
    revalidatePath("/admin/team");
    return { link, who: str(form, "name") };
  } catch (e) {
    if (e instanceof TeamError) return { error: e.message };
    throw e;
  }
}

export async function memberAction(_: TeamResult, form: FormData): Promise<TeamResult> {
  await requireAdmin("team");
  const id = Number(form.get("id"));
  const action = str(form, "action");
  try {
    let link: string | undefined;
    if (action === "reset") link = await resetMember(id);
    else if (action === "disable") await setMemberDisabled(id, true);
    else if (action === "enable") await setMemberDisabled(id, false);
    else if (action === "role") await setMemberRole(id, str(form, "role") as Role);
    else return { error: "Unknown action." };
    revalidatePath("/admin/team");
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
