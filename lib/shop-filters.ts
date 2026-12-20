import type { GridItem, Stage } from "@/components/shop-grid";
import type { ProductView } from "./store";

/** "4M+" -> 4, "1Y+" -> 12. null when the product has no age. */
export function ageMonths(ageFrom: string | null) {
  const m = /(\d+)\s*(m|y)/i.exec(ageFrom ?? "");
  return m ? Number(m[1]) * (m[2].toLowerCase() === "y" ? 12 : 1) : null;
}

/** Baby stages, picked by the age a product starts from. */
const STAGES = [
  { key: "newborn", label: "Newborn", from: 0, to: 4 },
  { key: "4-6m", label: "4 to 6 months", from: 4, to: 6 },
  { key: "6-12m", label: "6 to 12 months", from: 6, to: 12 },
  { key: "12m", label: "12 months and up", from: 12, to: Infinity },
];
export const stageOf = (ageFrom: string | null) => {
  const m = ageMonths(ageFrom);
  return m == null ? null : STAGES.find((s) => m >= s.from && m < s.to)?.key ?? null;
};

/** Gift ideas: products the team tags "gift" in the admin; until any is tagged, the sets. */
function giftPicker(all: ProductView[]) {
  const tagged = (p: ProductView) => p.tags.some((x) => /^gifts?\b/i.test(x.trim()));
  if (all.some(tagged)) return tagged;
  return (p: ProductView) => /\bsets?\b/i.test([p.productType, p.title, ...p.tags].filter(Boolean).join(" "));
}

export function gridItems(list: ProductView[], all: ProductView[] = list): GridItem[] {
  const gift = giftPicker(all);
  return list.map((p) => ({ type: p.productType, price: p.price, soldOut: p.soldOut, created: p.createdAt.getTime(), stage: stageOf(p.ageFrom), gift: gift(p) }));
}

/** The stages that have products, for the "Shop by stage" links. */
export function stagesFor(list: ProductView[]): Stage[] {
  return STAGES.map((s) => ({ s, n: list.filter((p) => stageOf(p.ageFrom) === s.key).length }))
    .filter((x) => x.n > 0).map(({ s, n }) => ({ key: s.key, label: s.label, sub: `${n} ${n === 1 ? "product" : "products"}` }));
}
