// Replaces store policies that still hold Shopify's template wording with the text in policy-text.ts.
// Runs on each Vercel build and does nothing once done: a policy is only replaced while it still has
// Shopify text ({{ … }}, {% … %} or "Shopify") or doesn't exist yet. Edits made in the admin are never replaced.
import { eq } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";
import { NEW_POLICIES } from "./policy-text";

const leftovers = (html: string) => /\{\{|\{%|shopify/i.test(html);

async function main() {
  if (NEW_POLICIES.some((p) => p.body.includes("[["))) {
    console.log("[policies] text still has gaps to fill, nothing replaced");
    return;
  }
  const d = db();
  for (const p of NEW_POLICIES) {
    const [row] = await d.select().from(t.pages).where(eq(t.pages.handle, p.handle));
    if (row && !leftovers(row.bodyHtml)) continue;
    const values = { title: p.title, bodyHtml: p.body, updatedAt: new Date() };
    if (row) await d.update(t.pages).set(values).where(eq(t.pages.handle, p.handle));
    else await d.insert(t.pages).values({ handle: p.handle, ...values });
    await logSystem({ area: "pages", action: row ? "edited" : "added", entity: p.handle, summary: `Build script: replaced Shopify wording in ${p.title}`,
      before: row ? { title: row.title, body: row.bodyHtml } : undefined, after: { title: p.title, body: p.body } });
    console.log(`[policies] replaced ${p.handle}`);
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error("[policies] skipped (store still builds):", e instanceof Error ? e.message : e); process.exit(0); });
