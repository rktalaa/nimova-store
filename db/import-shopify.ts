// Copies the product photos and the "Dropping in a few weeks" pictures from the old Shopify store into this
// store's database, so they keep working after the Shopify account closes. Runs on each Vercel build and
// does nothing once done: a product is only filled when it still has the starter pictures (/img/...), and
// the coming-soon row only when none of its items has a picture. Edits made in the admin are never replaced.
import { and, eq, sql } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";

const CDN = process.env.SHOPIFY_FILES_URL || "https://cdn.shopify.com/s/files/1/0760/9067/1239/files/";
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

// Product photos, in Shopify's order.
const PRODUCT_PHOTOS: Record<string, string[]> = {
  "3-in-1-baby-bowl": [
    "DSC_9577_2a1a61c3-d754-48be-8152-a617d760e398.jpg", "DSC_9574_eb2dc6a2-9f90-41cd-970c-fbd51c61d400.jpg",
    "DSC_9712_6efdacf9-da87-42f1-b0f2-d53241b1e2cd.jpg", "DSC_9725_2342ee69-ce77-4fe7-9941-93b65950d7b8.jpg",
    "DSC_9727_eb2a0d34-ac9f-4862-a4de-f5e6cb395703.jpg", "DSC_9734_f576fd39-3dff-43fd-aaca-a58c5f6e231d.jpg",
    "DSC_9602_fa5c3f89-b42d-4d4b-9b17-5f28abf12e9f.jpg", "ChatGPT_Image_Sep_15_2026_12_00_55_AM.png",
    "ChatGPT_Image_Sep_15_2026_12_03_27_AM.png", "WhatsApp_Image_2026-09-12_at_4.59.43_PM_11088a8f-0d04-450a-80fb-b8723f809d31.jpg",
    "ChatGPT_Image_Sep_15_2026_12_13_27_AM.png",
  ],
  "softstart-divided-plate": [
    "DSC_9584_8093cd41-e2e7-455d-a8f9-b1fd986b9ab8.jpg", "DSC_9585_4bc79ed9-6f1c-4683-81e8-6303c88c948a.jpg",
    "DSC_9706_706af660-2756-42f1-981a-69c9abd5f4de.jpg", "DSC_9708_f876b934-88c5-407e-80cd-cdb087493232.jpg",
    "DSC_9703_535bf794-0d74-42d1-b431-bba935147c52.jpg", "DSC_9722_4cbe1c01-a2a8-4769-b22b-8bd3451c945d.jpg",
    "DSC_9601_9bbe5049-f34f-48d3-8f30-1023825df71b.jpg",
  ],
  "mealtime-starter-set": [
    "DSC_9622.jpg", "DSC_9625.jpg", "DSC_9614.jpg", "DSC_9610.jpg", "DSC_9611.jpg", "DSC_9606.jpg", "DSC_9616.jpg",
    "DSC_9595.jpg", "DSC_9641.jpg", "DSC_9662.jpg", "DSC_9670.jpg", "DSC_9619.jpg", "WhatsApp_Image_2026-09-09_at_2.21.00_PM.jpg",
  ],
  "firsthold-spoon-fork": [
    "DSC_9592_dc1ab95c-4fbc-4c97-9b93-aefb1c1a36d8.jpg", "DSC_9687_c204e3ec-cdde-4711-91a4-2cd82e3cf42a.jpg",
    "DSC_9696_f57920b4-7a86-4e39-8f5a-54a4d3a53823.jpg", "DSC_9717_7071bed1-d3b5-4038-a4b5-0843317c4d3e.jpg",
    "DSC_9587_34ac7724-63e8-49f7-be1c-800fb752f9a2.jpg",
  ],
};

// The coming-soon strip on the Shopify home page, in its order, with a name for each picture.
const SOON: [string, string][] = [
  ["6622213790625.png", "Full Body Bib with Travel Bag, Safari"],
  ["8805313671099.png", "Full Body Bib with Travel Bag, Sage"],
  ["3793305633183.png", "Lightweight Pacifier Set of 2"],
  ["3790358220073.png", "Silicone Pacifier 2-Pack"],
  ["nimova_01__1.jpg", "Puree Spoon Set"],
  ["1-nimova-soon-cup-mint-clean.jpg", "3-in-1 Training & Sippy Cup, Mint"],
  ["2-nimova-soon-cup-cream-clean.jpg", "3-in-1 Training & Sippy Cup, Cream"],
  ["nimova_06__1.jpg", "Training Straw Cup, Cream"],
  ["nimova_04__4.jpg", "Training Straw Cup, Sage"],
  ["nimova_07__2.jpg", "Weighted Straw Cup, Cream"],
  ["nimova_05__3.jpg", "Weighted Straw Cup, Sage"],
  ["3-nimova-soon-cup-cream-2-clean.jpg", "3-in-1 Training & Sippy Cup, Speckled"],
];

const slug = (s: string) => s.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "image";

async function copy(file: string, width: number, name: string) {
  const d = db();
  const source = CDN + file;
  const [have] = await d.select({ id: t.media.id, name: t.media.name }).from(t.media).where(eq(t.media.source, source));
  if (have) return `/media/${have.id}/${have.name}`;
  try {
    // Shopify's CDN resizes on request; JPEG keeps the big PNGs small.
    const res = await fetch(`${CDN}${encodeURIComponent(file)}?width=${width}&format=pjpg`, { signal: AbortSignal.timeout(30000) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!res.ok || !TYPES[type]) { console.log(`  skipped ${file}: ${res.status} ${type}`); return null; }
    const buf = Buffer.from(await res.arrayBuffer());
    const fileName = `${slug(name)}.${TYPES[type]}`;
    const [row] = await d.insert(t.media).values({ name: fileName, type, data: buf.toString("base64"), bytes: buf.length, source })
      .onConflictDoNothing().returning({ id: t.media.id });
    if (!row) return copy(file, width, name);
    return `/media/${row.id}/${fileName}`;
  } catch (e) {
    console.log(`  skipped ${file}: ${(e as Error).message}`);
    return null;
  }
}

async function main() {
  try { process.loadEnvFile(".env.local"); } catch { /* use the shell's environment */ }
  const d = db();
  let changed = 0;

  for (const [handle, files] of Object.entries(PRODUCT_PHOTOS)) {
    const [p] = await d.select({ id: t.products.id, title: t.products.title }).from(t.products).where(eq(t.products.handle, handle));
    if (!p) continue;
    const imgs = await d.select({ url: t.productImages.url }).from(t.productImages).where(eq(t.productImages.productId, p.id));
    if (imgs.some((x) => !x.url.startsWith("/img/"))) continue; // already has its own pictures
    const urls: string[] = [];
    for (const [i, f] of files.entries()) {
      const u = await copy(f, 1600, `${handle}-${i + 1}`);
      if (u) urls.push(u);
    }
    if (urls.length < Math.ceil(files.length / 2)) { console.log(`  ${handle}: only ${urls.length} of ${files.length} copied, left as it was`); continue; }
    await d.delete(t.productImages).where(eq(t.productImages.productId, p.id));
    await d.insert(t.productImages).values(urls.map((url, position) => ({ productId: p.id, url, alt: p.title, position })));
    await logSystem({ area: "products", action: "edited", entity: `Product ${handle}`, summary: `Build script: copied ${urls.length} photos for ${handle} from Shopify`, before: { images: imgs.map((x) => x.url) }, after: { images: urls } });
    console.log(`  ${handle}: ${urls.length} photos from Shopify`);
    changed++;
  }

  const soonBlocks = await d.select().from(t.cmsBlocks).where(and(eq(t.cmsBlocks.page, "home"), eq(t.cmsBlocks.type, "soon")));
  for (const b of soonBlocks) {
    const items = Array.isArray(b.data.items) ? b.data.items : [];
    if (items.some((x) => typeof x === "object" && x && (x as { image?: string }).image)) continue;
    const next: { title: string; image: string; href: string }[] = [];
    for (const [f, title] of SOON) {
      const image = await copy(f, 800, `soon-${title}`);
      if (image) next.push({ title, image, href: "" });
    }
    if (next.length < 6) { console.log(`  coming soon: only ${next.length} pictures copied, left as it was`); continue; }
    await d.update(t.cmsBlocks).set({ data: { ...b.data, items: next } }).where(eq(t.cmsBlocks.id, b.id));
    await logSystem({ area: "home", action: "edited", entity: `Home coming soon row #${b.id}`, summary: `Build script: copied ${next.length} coming soon pictures from Shopify`, before: b.data, after: { ...b.data, items: next } });
    console.log(`  coming soon: ${next.length} pictures from Shopify`);
    changed++;
  }

  const [{ n }] = await d.select({ n: sql<number>`count(*)::int` }).from(t.media);
  console.log(`Shopify pictures: ${changed} updated, ${n} pictures stored.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error("Shopify picture copy failed (store still builds):", e); process.exit(0); });
