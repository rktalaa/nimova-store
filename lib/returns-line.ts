import { eq } from "drizzle-orm";
import { db, t } from "@/db";

/**
 * The short returns line under the checkout button, worded from the store's own refund policy so it never
 * promises more than the policy does: "Free 14-day returns." only when the policy says free and 14 days.
 */
export async function returnsLine(): Promise<string> {
  try {
    const [p] = await db().select({ body: t.pages.bodyHtml }).from(t.pages).where(eq(t.pages.handle, "policy-refund-policy"));
    const text = (p?.body ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
    if (!text) return "Need to send something back?";
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => /return/i.test(s));
    const days = sentences.map((s) => s.match(/\b(\d{1,3})[\s-]?(?:\(\w+\)\s)?(?:calendar |working |business )?days?\b/i)?.[1]).find(Boolean);
    const free = /\bfree returns?\b|\breturns? (?:are|is) free\b|\breturn(?:s|ing)? [^.]{0,40}free of charge\b/i.test(text);
    if (days) return `${free ? "Free " : ""}${days}-day returns.`;
    return free ? "Free returns." : "Need to send something back?";
  } catch (e) {
    console.error("returns line skipped", e);
    return "Need to send something back?";
  }
}
