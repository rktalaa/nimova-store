import { asc } from "drizzle-orm";
import { db, t } from "@/db";

/** Rows in `pages` whose handle starts with this are store policies, shown at /policies/<rest>. */
export const POLICY = "policy-";
export type PageKind = "policies" | "site";

export const kindOf = (handle: string): PageKind => (handle.startsWith(POLICY) ? "policies" : "site");
/** Where a page shows on the store. */
export const publicPath = (handle: string) => (handle.startsWith(POLICY) ? `/policies/${handle.slice(POLICY.length)}` : `/pages/${handle}`);
/** Linked from the store's header or footer, so they can be edited but not deleted. */
export const FIXED = new Set(["about-us", "contact", "faq", "how-we-develop-our-products"]);
export const canDelete = (handle: string) => kindOf(handle) === "site" && !FIXED.has(handle);

export async function allPages() {
  return db().select().from(t.pages).orderBy(asc(t.pages.sortOrder), asc(t.pages.title)); // store pages in footer order
}

export async function onePage(handle: string) {
  const all = await allPages();
  return all.find((p) => p.handle === handle);
}

/** Text left over from Shopify's policy templates, which should not show on this store. */
export const shopifyLeftovers = (html: string) => /\{\{|\{%|shopify/i.test(html);
