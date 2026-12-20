/** Store search: every word must match the title or the product's other details (type, age, SKU, lead, tags, points). */
export type Searchable = { title: string; productType: string | null; ageFrom: string | null; sku: string; lead: string | null; tags: string[]; points: string[] };

export const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
export const searchWords = (q: string) => norm(q).split(/\s+/).filter(Boolean);

/** Scores a product against every word of the search; 0 means one word didn't match. */
export function score(p: Searchable, words: string[]) {
  const title = norm(p.title);
  const rest = norm([p.productType, p.ageFrom, p.sku, p.lead, ...p.tags, ...p.points].filter(Boolean).join(" "));
  let total = 0;
  for (const w of words) {
    const stem = w.length > 3 ? w.replace(/(es|s)$/, "") : w; // bowls -> bowl, dishes -> dish
    if (title.includes(stem)) total += title.startsWith(stem) ? 4 : 3;
    else if (rest.includes(stem)) total += 1;
    else return 0;
  }
  return total;
}

/** Products matching a search, best first. */
export function searchProducts<T extends Searchable>(all: T[], q: string) {
  const words = searchWords(q);
  if (!words.length) return [];
  return all.map((p) => ({ p, s: score(p, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.p);
}
