// Checks and tidies what the home page block form sends, before it is saved or previewed.
import { okImageUrl } from "@/lib/upload";

export const str = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const okHref = (h: string) => h === "" || /^\/[^/]/.test(h) || /^https:\/\//.test(h);

/** Keeps only the fields each block type uses, and checks links. */
export function cleanBlock(type: string, d: Record<string, unknown>): Record<string, unknown> | string {
  const image = str(d.image, 1000), mobileImage = str(d.mobileImage, 1000), ctaHref = str(d.ctaHref, 500);
  if (image && !okImageUrl(image)) return "Image links must start with https:// or /.";
  if (mobileImage && !okImageUrl(mobileImage)) return "The phone picture link must start with https:// or /.";
  const image2 = str(d.image2, 1000);
  if (image2 && !okImageUrl(image2)) return "The second picture link must start with https:// or /.";
  if (!okHref(ctaHref)) return "Button links must start with / (a page on this store) or https://.";
  switch (type) {
    case "hero": return { image, mobileImage, title: str(d.title), text: str(d.text, 600), ctaLabel: str(d.ctaLabel, 40), ctaHref,
      style: str(d.style) === "offer" ? "offer" : "", eyebrow: str(d.eyebrow, 60), highlight: str(d.highlight, 40), highlightSub: str(d.highlightSub, 60),
      code: str(d.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, ""), image2: str(d.style) === "offer" ? image2 : "" };
    case "banner": return { image, mobileImage, title: str(d.title), text: str(d.text, 600), ctaLabel: str(d.ctaLabel, 40), ctaHref,
      tone: ["soft", "peach", ""].includes(str(d.tone)) ? str(d.tone) : "", flip: d.flip === true };
    case "products": return { title: str(d.title), handles: Array.isArray(d.handles) ? d.handles.map((h) => str(h, 120)).filter(Boolean).slice(0, 12) : [] };
    case "values": return { items: (Array.isArray(d.items) ? d.items : []).slice(0, 6).map((x) => (Array.isArray(x) ? [str(x[0], 80), str(x[1], 300)] : ["", ""])).filter(([h]) => h) };
    case "journal": return { title: str(d.title), blog: str(d.blog, 60).replace(/[^a-z0-9-]/g, "") || "news" };
    case "soon": {
      const items = (Array.isArray(d.items) ? d.items : []).map((x) => {
        const o = (typeof x === "string" ? { title: x } : x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return { title: str(o.title, 120), image: str(o.image, 1000), href: str(o.href, 500) };
      }).filter((x) => x.title).slice(0, 12);
      const bad = items.find((x) => x.image && !okImageUrl(x.image));
      if (bad) return `The picture for ${bad.title} must be a link starting with https:// or /.`;
      const badHref = items.find((x) => !okHref(x.href));
      if (badHref) return `The link for ${badHref.title} must start with / (a page on this store) or https://.`;
      return { title: str(d.title), items };
    }
    case "tiles": {
      const items = (Array.isArray(d.items) ? d.items : []).map((x) => {
        const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return { image: str(o.image, 1000), title: str(o.title, 80), href: str(o.href, 500) };
      }).filter((x) => x.image || x.title).slice(0, 4);
      const bad = items.find((x) => x.image && !okImageUrl(x.image));
      if (bad) return `The picture for ${bad.title || "a tile"} must be a link starting with https:// or /.`;
      const badHref = items.find((x) => !okHref(x.href));
      if (badHref) return `The link for ${badHref.title || "a tile"} must start with / (a page on this store) or https://.`;
      if (items.length === 1) return "Add at least two tiles (up to four).";
      return { title: str(d.title), items };
    }
    default: return "Unknown block type.";
  }
}

/** A date and time typed in the admin (a datetime-local field) read as UAE time, which has no daylight saving.
 * Empty gives null; anything unreadable gives undefined. */
export function dubaiTime(v: FormDataEntryValue | null | undefined): Date | null | undefined {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return undefined;
  const d = new Date(`${s}:00+04:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** The other way: a saved time as a datetime-local value in UAE time. */
export const dubaiLocal = (d: Date | null | undefined) => (d ? new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 16) : "");
