"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { slugify } from "@/lib/admin-journal";
import { POLICY, allPages, canDelete, kindOf, onePage, publicPath } from "@/lib/admin-pages";
import { cleanHtml } from "@/lib/html";
import { logActivity } from "@/lib/activity";

const Page = z.object({
  handle: z.string().trim().max(120), // the page being edited; empty for a new page
  newHandle: z.string().trim().max(90), // web address picked for a new page
  title: z.string().trim().min(1, "Give the page a title.").max(200),
  bodyHtml: z.string().max(500_000, "The page is too long to save in one go."),
  published: z.enum(["on", ""]).catch(""),
  showInFooter: z.enum(["on", ""]).catch(""),
  seoTitle: z.string().trim().max(120, "Keep the search title under 120 characters."),
  seoDescription: z.string().trim().max(320, "Keep the search description under 320 characters."),
});

export async function savePageAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("cms");
  const r = Page.safeParse(Object.fromEntries(["handle", "newHandle", "title", "bodyHtml", "published", "showInFooter", "seoTitle", "seoDescription"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!r.success) return r.error.issues[0]?.message ?? "Check the form and try again.";
  const v = r.data;
  const body = cleanHtml(v.bodyHtml);
  if (!body) return "The page is empty. Write something before saving.";
  const d = db();
  let handle = v.handle;
  // Policies are always shown and live in the footer's own links, so only store pages have these switches.
  const extra = (h: string) => ({
    published: kindOf(h) === "policies" ? true : v.published === "on",
    showInFooter: kindOf(h) === "site" && v.showInFooter === "on",
    seoTitle: v.seoTitle || null, seoDescription: v.seoDescription || null,
  });
  const keep = (x: { title: string; bodyHtml: string; published: boolean; showInFooter: boolean; seoTitle: string | null; seoDescription: string | null }) =>
    ({ title: x.title, published: x.published, inFooter: x.showInFooter, seoTitle: x.seoTitle, seoDescription: x.seoDescription, body: x.bodyHtml });
  if (handle) {
    const old = await onePage(handle);
    if (!old) return "This page was deleted.";
    const next = { title: v.title, bodyHtml: body, ...extra(handle) };
    await d.update(t.pages).set({ ...next, updatedAt: new Date() }).where(eq(t.pages.handle, handle));
    if (JSON.stringify(keep(old)) !== JSON.stringify(keep(next))) {
      const what = old.published !== next.published ? (next.published ? "Published" : "Unpublished") : "Edited";
      await logActivity(me, { area: "pages", action: what.toLowerCase(), entity: publicPath(handle), summary: `${what} page ${v.title} (${publicPath(handle)})`,
        before: keep(old), after: keep(next) });
    }
  } else {
    handle = slugify(v.newHandle || v.title);
    if (!handle) return "The web address needs at least one letter or number.";
    if (handle.startsWith(POLICY)) return "Web addresses starting with “policy-” are kept for policies. Pick another.";
    if (await onePage(handle)) return "Another page already uses this web address. Change it under Web address.";
    const sortOrder = Math.max(0, ...(await allPages()).map((p) => p.sortOrder)) + 10; // new pages go last in the footer
    const next = { title: v.title, bodyHtml: body, ...extra(handle) };
    await d.insert(t.pages).values({ handle, ...next, sortOrder, updatedAt: new Date() });
    await logActivity(me, { area: "pages", action: "added", entity: publicPath(handle), summary: `Added page ${v.title} (${publicPath(handle)})${next.published ? "" : " as a draft"}`, after: keep(next) });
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

/** Store pages list: move a page up or down the footer order, or tick it in or out of the footer. */
export async function pageListAction(form: FormData) {
  const me = await requireAdmin("cms");
  const handle = String(form.get("handle") ?? "");
  const op = String(form.get("op") ?? "");
  const site = (await allPages()).filter((p) => kindOf(p.handle) === "site").sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
  const i = site.findIndex((p) => p.handle === handle);
  if (i < 0) redirect("/admin/pages/site");
  const p = site[i];
  if (op === "up" || op === "down") {
    const j = op === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < site.length) {
      const [x] = site.splice(i, 1);
      site.splice(j, 0, x);
      // Renumber in tens, so the order is always clean.
      for (const [n, row] of site.entries()) if (row.sortOrder !== (n + 1) * 10) await db().update(t.pages).set({ sortOrder: (n + 1) * 10 }).where(eq(t.pages.handle, row.handle));
      await logActivity(me, { area: "pages", action: "moved", entity: publicPath(handle), summary: `Moved page ${p.title} ${op} the footer order` });
    }
  } else if (op === "footer") {
    await db().update(t.pages).set({ showInFooter: !p.showInFooter }).where(eq(t.pages.handle, handle));
    await logActivity(me, { area: "pages", action: p.showInFooter ? "hidden" : "shown", entity: publicPath(handle),
      summary: `${p.showInFooter ? "Took" : "Put"} page ${p.title} ${p.showInFooter ? "out of" : "in"} the footer`, before: { inFooter: p.showInFooter }, after: { inFooter: !p.showInFooter } });
  }
  revalidatePath("/", "layout");
  redirect("/admin/pages/site");
}
