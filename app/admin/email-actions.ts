"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { emailReady, sampleMail, sendEmail } from "@/lib/email";
import { TemplateError, checkWording, isTemplateKey, resetWording, saveWording, wording } from "@/lib/email-templates";
import { logActivity } from "@/lib/activity";

const str = (f: FormData, k: string, max = 5000) => String(f.get(k) ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
export type EmailResult = { ok: boolean; msg: string } | null;

export async function emailTemplateAction(_: EmailResult, form: FormData): Promise<EmailResult> {
  const admin = await requireAdmin("emails");
  const key = str(form, "key", 40);
  if (!isTemplateKey(key)) return { ok: false, msg: "Unknown email." };
  const w = { subject: str(form, "subject", 300), heading: str(form, "heading", 300), body: str(form, "body") };
  const action = str(form, "action", 20);
  try {
    const was = await wording(key);
    const before = { subject: was.subject, heading: was.heading, body: was.body };
    if (action === "reset") {
      await resetWording(key);
      await logActivity(admin, { area: "emails", action: "reset", entity: `Email ${key}`, summary: `Put the ${key} email back to the default wording`, before });
      revalidatePath("/admin/emails");
      return { ok: true, msg: "Back to the default wording." };
    }
    checkWording(key, w);
    if (action === "test") {
      const to = str(form, "to", 200).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, msg: "Type the address to send the test to." };
      if (!emailReady()) return { ok: false, msg: "Email isn't connected yet: RESEND_API_KEY is missing in Vercel." };
      const m = sampleMail(key, to, w);
      const r = await sendEmail({ ...m, subject: `[Test] ${m.subject}` });
      return r.sent ? { ok: true, msg: `Test sent to ${to}, with made-up order details. Unsaved changes were used.` } : { ok: false, msg: `Not sent: ${"error" in r ? r.error : "email service refused it"}` };
    }
    await saveWording(key, w, admin.name || admin.email || "Owner");
    await logActivity(admin, { area: "emails", action: "edited", entity: `Email ${key}`, summary: `Edited the wording of the ${key} email`, before, after: w });
  } catch (e) {
    if (e instanceof TemplateError) return { ok: false, msg: e.message };
    throw e;
  }
  revalidatePath("/admin/emails");
  return { ok: true, msg: "Saved. New emails use this wording." };
}
