// Adds the store's launch offer once: code NIMOVA, 20% off a customer's first order, shown in the offer strip.
// Runs on each Vercel build but only does anything the first time (a store_settings row marks it done),
// so edits made in the admin, or switching the code off, are never undone.
import { sql } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";

async function main() {
  try { process.loadEnvFile(".env.local"); } catch { /* use the shell's environment */ }
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = 'offer_nimova_added'`);
  if (done) { console.log("Offer NIMOVA was added before; leaving it as the admin has it."); return; }
  // A code already called NIMOVA is left as it is.
  const added = await d.insert(t.discounts).values({
    code: "NIMOVA", kind: "percent", value: 20, countries: [], oncePerEmail: true, firstOrderOnly: true,
    showOnSite: true, siteText: null, active: true, note: "New customer offer: 20% off the first order (added 13 Dec 2026).",
  }).onConflictDoNothing().returning({ id: t.discounts.id });
  if (added.length) await logSystem({ area: "discounts", action: "added", entity: "Code NIMOVA", summary: "Build script: added discount code NIMOVA (20% off a first order)" });
  await d.insert(t.storeSettings).values({ key: "offer_nimova_added", value: true, updatedBy: "build" }).onConflictDoNothing();
  const [{ n }] = await d.select({ n: sql<number>`count(*)::int` }).from(t.discounts);
  console.log(`Offer NIMOVA added (${n} codes in the store).`);
}

main().then(() => process.exit(0), (e) => { console.error("[offers] skipped (store still builds):", e instanceof Error ? e.message : e); process.exit(0); });
