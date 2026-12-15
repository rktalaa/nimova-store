// One-time home page refresh (13 Dec 2026): the first banner becomes a festival sale banner for code NIMOVA,
// and the suction bowl banner gets a real product photo in place of the old graphic.
// Runs on each Vercel build but only does anything the first time (a store_settings row marks it done),
// so later edits made in the admin are never undone.
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";

const logBlock = (b: { id: number; type: string; data: Record<string, unknown> }, after: Record<string, unknown>, why: string) =>
  logSystem({ area: "home", action: "edited", entity: `Home ${b.type === "hero" ? "main banner" : b.type} #${b.id}`, summary: `Build script: ${why}`, before: b.data, after });

const MARK = "home_banners_dec13";
const MARK2 = "home_hero_title_dec13b";
const OLD_TITLE = "Introducing the nimova festival offer";
const TITLE = "Celebrate the season with nimova"; // Raman's pick, 13 Dec 2026

/** Second pass: swaps the sale banner headline once, only if it still has the first wording. */
async function retitle() {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK2}`);
  if (done) return;
  const heroes = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "hero")));
  for (const h of heroes) if (h.data.title === OLD_TITLE) {
    await d.update(t.cmsBlocks).set({ data: { ...h.data, title: TITLE } }).where(eq(t.cmsBlocks.id, h.id));
    await logBlock(h, { ...h.data, title: TITLE }, "changed the sale banner headline");
  }
  await d.insert(t.storeSettings).values({ key: MARK2, value: true, updatedBy: "build" }).onConflictDoNothing();
  console.log("Sale banner headline updated.");
}

const MARK3 = "home_hero_mix_dec13c";
/** Third pass: the sale banner picture becomes a mix of the suction bowl and the spoon and fork (Raman, 13 Dec),
 *  only if the banner still shows the weaning set photo that the first pass put there. */
async function mixPicture() {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK3}`);
  if (done) return;
  const setImage = await productImage("mealtime-starter-set", 0);
  const bowlImage = await productImage("3-in-1-baby-bowl", 0);
  const cutleryImage = await productImage("firsthold-spoon-fork", 0);
  if (bowlImage && cutleryImage) {
    const heroes = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "hero")));
    for (const h of heroes) {
      if (h.data.style === "offer" && (!h.data.image || h.data.image === setImage) && !h.data.image2)
      {
        await d.update(t.cmsBlocks).set({ data: { ...h.data, image: bowlImage, image2: cutleryImage } }).where(eq(t.cmsBlocks.id, h.id));
        await logBlock(h, { ...h.data, image: bowlImage, image2: cutleryImage }, "set the sale banner pictures to the bowl and spoon mix");
      }
    }
  }
  await d.insert(t.storeSettings).values({ key: MARK3, value: true, updatedBy: "build" }).onConflictDoNothing();
  console.log("Sale banner picture set to the bowl and spoon mix.");
}

const MARK4 = "home_bowl_banner_dec13d";
/** Fourth pass: the suction bowl banner uses the bowl photo on the wooden table (gallery photo 5), Raman's pick on 13 Dec,
 *  only if the banner still shows the photo the first pass set. */
async function bowlBannerPhoto() {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK4}`);
  if (done) return;
  const oldImage = await productImage("3-in-1-baby-bowl", 2);
  const newImage = await productImage("3-in-1-baby-bowl", 4);
  if (newImage) {
    const banners = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "banner")));
    for (const b of banners)
      if (b.data.ctaHref === "/products/3-in-1-baby-bowl" && (!b.data.image || b.data.image === oldImage))
      {
        await d.update(t.cmsBlocks).set({ data: { ...b.data, image: newImage } }).where(eq(t.cmsBlocks.id, b.id));
        await logBlock(b, { ...b.data, image: newImage }, "changed the suction bowl banner photo");
      }
  }
  await d.insert(t.storeSettings).values({ key: MARK4, value: true, updatedBy: "build" }).onConflictDoNothing();
  console.log("Suction bowl banner photo updated.");
}

const MARK5 = "home_hero_festival_back_dec15";
/** Fifth pass (Raman's yes, 15 Dec): the main banner had been changed to a plain photo banner in the admin on 14 or 15 Dec.
 *  Brings the festival sale banner back as it was on 13 Dec, once, and only if the shared banner isn't already the sale look. */
async function festivalBack() {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK5}`);
  if (done) return;
  const bowlImage = await productImage("3-in-1-baby-bowl", 0);
  const cutleryImage = await productImage("firsthold-spoon-fork", 0);
  const heroes = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "hero"), isNull(t.cmsBlocks.country)));
  for (const h of heroes) {
    if (h.data.style === "offer" || !bowlImage) continue;
    const data = {
      style: "offer", eyebrow: "Festival sale", title: TITLE,
      highlight: "Flat 20% off", highlightSub: "your first order",
      text: "Feeding essentials for your little one's first bites. Cash on delivery, delivered to your door.",
      code: "NIMOVA", ctaLabel: "Shop the sale", ctaHref: "/collections/all",
      image: bowlImage, image2: cutleryImage, mobileImage: "",
    };
    await d.update(t.cmsBlocks).set({ data, enabled: true }).where(eq(t.cmsBlocks.id, h.id));
    await logBlock(h, data, "brought the festival sale banner back (Raman's yes, 15 Dec)");
  }
  await d.insert(t.storeSettings).values({ key: MARK5, value: true, updatedBy: "build" }).onConflictDoNothing();
  console.log("Festival sale banner brought back.");
}

const MARK6 = "home_hero_eyebrow_dec15b";
const EYEBROW = "Get additional 20% off this festival season"; // Raman's words, 15 Dec, in place of "Festival sale"
/** Sixth pass: the sale banner's small top line uses Raman's wording, once, only if it still says "Festival sale". */
async function eyebrow() {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK6}`);
  if (done) return;
  const heroes = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "hero")));
  for (const h of heroes) if (h.data.eyebrow === "Festival sale") {
    await d.update(t.cmsBlocks).set({ data: { ...h.data, eyebrow: EYEBROW } }).where(eq(t.cmsBlocks.id, h.id));
    await logBlock(h, { ...h.data, eyebrow: EYEBROW }, "changed the sale banner's top line (Raman's words, 15 Dec)");
  }
  await d.insert(t.storeSettings).values({ key: MARK6, value: true, updatedBy: "build" }).onConflictDoNothing();
  console.log("Sale banner top line updated.");
}

const MARK7 = "home_hero_shorter_dec15c";
/** Seventh pass (Raman, 15 Dec: "too much text"): the sale banner drops its top line and its small paragraph,
 *  keeping the headline, the 20% badge, the button and the code. Once, only while it still has the top line set above. */
async function lessText() {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK7}`);
  if (done) return;
  const heroes = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "hero")));
  for (const h of heroes) if (h.data.eyebrow === EYEBROW) {
    const data = { ...h.data, eyebrow: "", text: "" };
    await d.update(t.cmsBlocks).set({ data }).where(eq(t.cmsBlocks.id, h.id));
    await logBlock(h, data, "took the top line and small paragraph off the sale banner (Raman, 15 Dec)");
  }
  await d.insert(t.storeSettings).values({ key: MARK7, value: true, updatedBy: "build" }).onConflictDoNothing();
  console.log("Sale banner text cut down.");
}

async function productImage(handle: string, nth: number) {
  const [p] = await db().select({ id: t.products.id }).from(t.products).where(eq(t.products.handle, handle));
  if (!p) return "";
  const imgs = await db().select({ url: t.productImages.url }).from(t.productImages).where(eq(t.productImages.productId, p.id)).orderBy(asc(t.productImages.position), asc(t.productImages.id));
  return (imgs[nth] ?? imgs[0])?.url ?? "";
}

async function main() {
  try { process.loadEnvFile(".env.local"); } catch { /* use the shell's environment */ }
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${MARK}`);
  if (done) { await retitle(); await mixPicture(); await bowlBannerPhoto(); await festivalBack(); await eyebrow(); await lessText(); console.log("Home banners were refreshed before; leaving them as the admin has them."); return; }

  const blocks = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), isNull(t.cmsBlocks.country))).orderBy(asc(t.cmsBlocks.position));
  const hero = blocks.find((b) => b.type === "hero");
  const setImage = await productImage("mealtime-starter-set", 0);
  if (hero) {
    const data = {
      style: "offer", eyebrow: "Festival sale", title: TITLE,
      highlight: "Flat 20% off", highlightSub: "your first order",
      text: "Feeding essentials for your little one's first bites. Cash on delivery, delivered to your door.",
      code: "NIMOVA", ctaLabel: "Shop the sale", ctaHref: "/collections/all",
      image: setImage || String(hero.data.image ?? ""), mobileImage: "",
    };
    await d.update(t.cmsBlocks).set({ data }).where(eq(t.cmsBlocks.id, hero.id));
    await logBlock(hero, data, "turned the main banner into the festival sale banner");
  }
  const bowl = blocks.find((b) => b.type === "banner" && b.data.ctaHref === "/products/3-in-1-baby-bowl");
  const bowlImage = await productImage("3-in-1-baby-bowl", 2);
  if (bowl && bowlImage) {
    await d.update(t.cmsBlocks).set({ data: { ...bowl.data, image: bowlImage } }).where(eq(t.cmsBlocks.id, bowl.id));
    await logBlock(bowl, { ...bowl.data, image: bowlImage }, "gave the suction bowl banner a product photo");
  }

  await d.insert(t.storeSettings).values({ key: MARK, value: true, updatedBy: "build" }).onConflictDoNothing();
  await d.insert(t.storeSettings).values({ key: MARK2, value: true, updatedBy: "build" }).onConflictDoNothing();
  await mixPicture();
  await bowlBannerPhoto();
  console.log(`Home banners refreshed (hero ${hero ? "updated" : "missing"}, bowl banner ${bowl && bowlImage ? "updated" : "unchanged"}).`);
}

main().then(() => process.exit(0), (e) => { console.error("[home banners] skipped (store still builds):", e instanceof Error ? e.message : e); process.exit(0); });
