// One-time changes to a country's delivery settings, asked for by the owner.
// Runs on each Vercel build but each change only happens once (a store_settings row marks it done),
// so later edits made in the admin are never undone.
import { eq, sql } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";

type Change = { mark: string; code: string; set: { freeShippingOver?: number | null; shippingFee?: number }; why: string };

const CHANGES: Change[] = [
  // 15 Dec 2026: UAE free delivery from AED 49 (was AED 100). Other countries unchanged.
  { mark: "ae_free_delivery_49_dec15", code: "AE", set: { freeShippingOver: 4900 }, why: "UAE free delivery from AED 49" },
];

async function main() {
  try { process.loadEnvFile(".env.local"); } catch { /* use the shell's environment */ }
  const d = db();
  for (const c of CHANGES) {
    const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${c.mark}`);
    if (done) { console.log(`[countries] ${c.mark}: done before, leaving the admin's settings.`); continue; }
    const [had] = await d.select().from(t.countries).where(eq(t.countries.code, c.code));
    if (had) {
      await d.update(t.countries).set(c.set).where(eq(t.countries.code, c.code));
      const before: Record<string, unknown> = {};
      for (const k of Object.keys(c.set)) before[k] = (had as Record<string, unknown>)[k];
      await logSystem({ area: "settings", action: "edited", entity: `Country ${c.code}`, summary: `Build script: ${c.why}`, before, after: c.set });
      console.log(`[countries] ${c.mark}: ${JSON.stringify(before)} -> ${JSON.stringify(c.set)}`);
    } else console.log(`[countries] ${c.mark}: no ${c.code} row, nothing changed.`);
    await d.insert(t.storeSettings).values({ key: c.mark, value: true, updatedBy: "build" }).onConflictDoNothing();
  }
}

main().then(() => process.exit(0), (e) => { console.error("[countries] skipped (store still builds):", e instanceof Error ? e.message : e); process.exit(0); });
