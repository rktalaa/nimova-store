"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { slugify } from "@/lib/admin-journal";
import { POLICY, canDelete, kindOf, onePage, publicPath } from "@/lib/admin-pages";
import { cleanHtml } from "@/lib/html";
import { logActivity } from "@/lib/activity";

const Page = z.object({
  handle: z.string().trim().max(120), // the page being edited; empty for a new page
  newHandle: z.string().trim().max(90), // web address picked for a new page
  title: z.string().trim().min(1, "Give the page a title.").max(200),
  bodyHtml: z.string().max(500_000, "The page is too long to save in one go."),
});

export async function savePageAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("cms");
  const r = Page.safeParse(Object.fromEntries(["handle", "newHandle", "title", "bodyHtml"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!r.success) return r.error.issues[0]?.message ?? "Check the form and try again.";
  const v = r.data;
  const body = cleanHtml(v.bodyHtml);
  if (!body) return "The page is empty. Write something before saving.";
  const d = db();
  let handle = v.handle;
  if (handle) {
    const old = await onePage(handle);
    if (!old) return "This page was deleted.";
    await d.update(t.pages).set({ title: v.title, bodyHtml: body, updatedAt: new Date() }).where(eq(t.pages.handle, handle));
    if (old.title !== v.title || old.bodyHtml !== body)
      await logActivity(me, { area: "pages", action: "edited", entity: publicPath(handle), summary: `Edited page ${v.title} (${publicPath(handle)})`,
        before: { title: old.title, body: old.bodyHtml }, after: { title: v.title, body } });
  } else {
    handle = slugify(v.newHandle || v.title);
    if (!handle) return "The web address needs at least one letter or number.";
    if (handle.startsWith(POLICY)) return "Web addresses starting with “policy-” are kept for policies. Pick another.";
    if (await onePage(handle)) return "Another page already uses this web address. Change it under Web address.";
    await d.insert(t.pages).values({ handle, title: v.title, bodyHtml: body, updatedAt: new Date() });
    await logActivity(me, { area: "pages", action: "added", entity: publicPath(handle), summary: `Added page ${v.title} (${publicPath(handle)})`, after: { title: v.title, body } });
  }
  revalidatePath(publicPath(handle));
  revalidatePath("/", "layout");
  redirect(`/admin/pages/edit/${handle}?saved=1`);
}

export async function deletePageAction(form: FormData) {
  const me = await requireAdmin("cms");
  const handle = String(form.get("handle") ?? "");
  const p = await onePage(handle);
  if (p && canDelete(p.handle)) {
    await db().delete(t.pages).where(eq(t.pages.handle, p.handle));
    await logActivity(me, { area: "pages", action: "deleted", entity: publicPath(p.handle), summary: `Deleted page ${p.title} (${publicPath(p.handle)})`, before: { title: p.title, body: p.bodyHtml } });
    revalidatePath(publicPath(p.handle));
    revalidatePath("/", "layout");
  }
  redirect(`/admin/pages/${p ? kindOf(p.handle) : "site"}?deleted=1`);
}
