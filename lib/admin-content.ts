import { and, asc, eq, max } from "drizzle-orm";
import { db, t } from "@/db";

export const BLOCK_TYPES: Record<string, { label: string; help: string }> = {
  hero: { label: "Big banner", help: "Full-width picture with a headline and a button, at the top of the page." },
  banner: { label: "Picture and text", help: "A picture beside a headline, a line of text and a button." },
  products: { label: "Product row", help: "A row of products you pick." },
  values: { label: "Three promises", help: "Three short headings with a line each." },
  journal: { label: "Blog posts", help: "The latest four posts from a blog." },
  soon: { label: "Coming soon", help: "A row of products that are on the way, each with its picture and name, like Dropping in a few weeks." },
};

export async function homeBlocks(page = "home") {
  return db().select().from(t.cmsBlocks).where(eq(t.cmsBlocks.page, page)).orderBy(asc(t.cmsBlocks.position), asc(t.cmsBlocks.id));
}

export async function getBlock(id: number) {
  const [b] = await db().select().from(t.cmsBlocks).where(eq(t.cmsBlocks.id, id));
  return b ?? null;
}

export async function addBlock(type: string, page = "home") {
  if (!(type in BLOCK_TYPES)) throw new Error("Unknown block type");
  const [{ m }] = await db().select({ m: max(t.cmsBlocks.position) }).from(t.cmsBlocks).where(eq(t.cmsBlocks.page, page));
  const data: Record<string, unknown> =
    type === "values" ? { items: [["", ""], ["", ""], ["", ""]] } : type === "products" ? { title: "", handles: [] } : type === "soon" ? { title: "Dropping in a few weeks", items: [] } : { title: "" };
  const [b] = await db().insert(t.cmsBlocks).values({ page, position: (m ?? 0) + 1, type, data, enabled: false }).returning();
  return b;
}

export async function saveBlock(id: number, data: Record<string, unknown>, country: string | null, enabled: boolean) {
  await db().update(t.cmsBlocks).set({ data, country, enabled }).where(eq(t.cmsBlocks.id, id));
}

/** A copy of a block shown only in one country, in the same spot; the shared one still shows everywhere else. */
export async function countryCopy(id: number, country: string) {
  const b = await getBlock(id);
  if (!b) return null;
  const [c] = await db().insert(t.cmsBlocks).values({ page: b.page, position: b.position, type: b.type, data: b.data, country, enabled: b.enabled }).returning();
  return c;
}

/** Swaps a spot on the page with the one above or below; country copies move with their spot. */
export async function moveBlock(id: number, dir: -1 | 1) {
  const b = await getBlock(id);
  if (!b) return;
  const all = await homeBlocks(b.page);
  const spots = [...new Set(all.map((x) => x.position))];
  const i = spots.indexOf(b.position), j = i + dir;
  if (j < 0 || j >= spots.length) return;
  const [a, c] = [spots[i], spots[j]];
  await db().update(t.cmsBlocks).set({ position: -1 }).where(and(eq(t.cmsBlocks.page, b.page), eq(t.cmsBlocks.position, a)));
  await db().update(t.cmsBlocks).set({ position: a }).where(and(eq(t.cmsBlocks.page, b.page), eq(t.cmsBlocks.position, c)));
  await db().update(t.cmsBlocks).set({ position: c }).where(and(eq(t.cmsBlocks.page, b.page), eq(t.cmsBlocks.position, -1)));
}

export async function deleteBlock(id: number) {
  await db().delete(t.cmsBlocks).where(eq(t.cmsBlocks.id, id));
}

// ---------- countries: where the store sells, delivery times, fees and warehouses ----------
export async function allCountries() {
  return db().select().from(t.countries).orderBy(asc(t.countries.sortOrder));
}
