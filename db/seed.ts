// Loads the starting content. Run once after `npm run db:push`:  npm run db:seed
// With --if-empty it does nothing when products already exist (used by the Vercel build).
// Safe to run again: it updates rows that already exist and never touches orders or customers.
import { sql } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";
import { COUNTRIES, FULL_POSTS, HOME_BLOCKS, PAGES, POSTS, PRODUCTS } from "./seed-data";

async function main() {
  try { process.loadEnvFile(".env.local"); } catch { /* use the shell's environment */ }
  const d = db();

  // On each Vercel build: only load the starting content into an empty database, so later edits are kept.
  if (process.argv.includes("--if-empty")) {
    const [{ n }] = await d.select({ n: sql<number>`count(*)::int` }).from(t.products);
    if (n > 0) { console.log(`Seed skipped: ${n} products already in the database.`); return; }
  }

  for (const c of COUNTRIES) {
    await d.insert(t.countries).values(c).onConflictDoUpdate({ target: t.countries.code, set: c });
  }

  for (const [i, p] of PRODUCTS.entries()) {
    const { images, prices, ...row } = p;
    const values = { ...row, sortOrder: i };
    const [saved] = await d.insert(t.products).values(values)
      .onConflictDoUpdate({ target: t.products.handle, set: values }).returning({ id: t.products.id });
    await d.delete(t.productImages).where(sql`${t.productImages.productId} = ${saved.id}`);
    await d.insert(t.productImages).values(images.map((url, position) => ({ productId: saved.id, url, alt: p.title, position })));
    for (const [currency, amount] of Object.entries(prices)) {
      await d.insert(t.productPrices).values({ productId: saved.id, currency, amount })
        .onConflictDoUpdate({ target: [t.productPrices.productId, t.productPrices.currency], set: { amount } });
    }
    await d.insert(t.inventory).values({ productId: saved.id, warehouseCode: "DXB-01", onHand: 0 }).onConflictDoNothing();
  }

  for (const [handle, title, date, author, summary, cover] of POSTS) {
    const values = {
      blog: "news", handle, title, author: author || null, summary, coverUrl: cover,
      bodyHtml: FULL_POSTS[handle] ?? null, publishedAt: new Date(`${date}T08:00:00Z`),
    };
    await d.insert(t.posts).values(values).onConflictDoUpdate({ target: [t.posts.blog, t.posts.handle], set: values });
  }

  for (const p of PAGES) {
    await d.insert(t.pages).values(p).onConflictDoUpdate({ target: t.pages.handle, set: p });
  }

  await d.delete(t.cmsBlocks).where(sql`${t.cmsBlocks.page} = 'home' and ${t.cmsBlocks.country} is null`);
  await d.insert(t.cmsBlocks).values(HOME_BLOCKS.map((b, i) => ({ page: "home", position: (i + 1) * 10, type: b.type, data: b.data })));

  await logSystem({ area: "home", action: "seeded", entity: "Starter content", summary: `Build script: filled an empty store with starter content (${PRODUCTS.length} products, ${HOME_BLOCKS.length} home blocks, ${PAGES.length} pages)` });
  console.log(`Seeded ${COUNTRIES.length} countries, ${PRODUCTS.length} products, ${POSTS.length} posts, ${PAGES.length} pages, ${HOME_BLOCKS.length} home blocks.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
