import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";

/**
 * The shop's look, edited on the admin's Theme page: colours, fonts, logo, favicon, announcement bar,
 * header menu and footer columns. Kept as one store_settings row ("theme"). Anything left empty uses the
 * store's built-in look, so a store that never opens the Theme page looks exactly as before.
 */
export type Link = { label: string; href: string };
export type FooterColumn = { title: string; links: Link[] };
export type Colours = { bg: string; header: string; button: string; text: string; offer: string; sale: string };
export type Theme = {
  colours: Colours; // "" = built-in colour
  headFont: FontKey;
  bodyFont: FontKey;
  logoUrl: string;
  faviconUrl: string;
  announcement: string; // shown above the header when set
  announcementHref: string;
  nav: Link[] | null; // null = the built-in menu (NAV)
  footer: FooterColumn[] | null; // null = built from the store pages ticked "show in footer"
};

/** Fonts the Theme page offers. Each is loaded in app/layout.tsx and switched with a CSS variable. */
export const FONTS = {
  barlow: { label: "Barlow (current headings)", css: "var(--f-barlow)" },
  inter: { label: "Inter (current text)", css: "var(--f-inter)" },
  quicksand: { label: "Quicksand", css: "var(--f-quicksand)" },
  hanken: { label: "Hanken Grotesk", css: "var(--f-hanken)" },
  poppins: { label: "Poppins", css: "var(--f-poppins)" },
} as const;
export type FontKey = keyof typeof FONTS;
export const isFont = (k: unknown): k is FontKey => typeof k === "string" && k in FONTS;

/** The built-in colours, shown in the Theme page's colour fields. */
export const DEFAULT_COLOURS: Colours = { bg: "#ffffff", header: "#121212", button: "#151515", text: "#151515", offer: "#2f5d2a", sale: "#2f5d2a" };
export const COLOUR_LABELS: Record<keyof Colours, string> = {
  bg: "Page background", header: "Header", button: "Buttons", text: "Text", offer: "Offer strip", sale: "Sale badges",
};

export const NAV: Link[] = [
  { href: "/", label: "Home" },
  { href: "/collections/all", label: "Shop" },
  { href: "/blogs/news", label: "Blogs" },
  { href: "/pages/contact", label: "Contact" },
  { href: "/pages/about-us", label: "About Us" },
];

export const DEFAULT_THEME: Theme = {
  colours: { bg: "", header: "", button: "", text: "", offer: "", sale: "" },
  headFont: "barlow", bodyFont: "inter", logoUrl: "", faviconUrl: "", announcement: "", announcementHref: "", nav: null, footer: null,
};

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
export const okHref = (h: string) => /^\/(?!\/)/.test(h) || /^https:\/\/[^\s"'<>]+$/.test(h) || /^mailto:[^\s"'<>]+$/.test(h);
const links = (v: unknown, max: number): Link[] =>
  (Array.isArray(v) ? v : []).map((x) => ({ label: str((x as Link)?.label, 60), href: str((x as Link)?.href, 500) })).filter((x) => x.label && okHref(x.href)).slice(0, max);

/** Makes a theme safe to use from whatever was stored or posted: bad colours, fonts and links are dropped. */
export function normaliseTheme(raw: unknown): Theme {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const c = (r.colours && typeof r.colours === "object" ? r.colours : {}) as Record<string, unknown>;
  const colours = Object.fromEntries((Object.keys(DEFAULT_COLOURS) as (keyof Colours)[]).map((k) => {
    const v = str(c[k], 7).toLowerCase();
    return [k, isHex(v) && v !== DEFAULT_COLOURS[k] ? v : ""];
  })) as Colours;
  const img = (v: unknown) => { const u = str(v, 1000); return /^\/[^/]/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ""; };
  const href = str(r.announcementHref, 500);
  return {
    colours,
    headFont: isFont(r.headFont) ? r.headFont : "barlow",
    bodyFont: isFont(r.bodyFont) ? r.bodyFont : "inter",
    logoUrl: img(r.logoUrl), faviconUrl: img(r.faviconUrl),
    announcement: str(r.announcement, 160), announcementHref: href && okHref(href) ? href : "",
    nav: Array.isArray(r.nav) ? links(r.nav, 10) : null,
    footer: Array.isArray(r.footer)
      ? r.footer.map((x) => ({ title: str((x as FooterColumn)?.title, 40), links: links((x as FooterColumn)?.links, 12) })).filter((x) => x.title || x.links.length).slice(0, 4)
      : null,
  };
}

export async function getTheme(): Promise<Theme> {
  try {
    const [row] = await db().select().from(t.storeSettings).where(eq(t.storeSettings.key, "theme"));
    return row ? normaliseTheme(row.value) : DEFAULT_THEME;
  } catch (e) {
    console.error("theme read failed, using the built-in look", e);
    return DEFAULT_THEME;
  }
}

/** Dark or light text for a background colour, whichever reads better. */
export function inkFor(hex: string) {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return (1.05 / (lum + 0.05)) > ((lum + 0.05) / 0.0575) ? "#ffffff" : "#151515"; // white vs #151515 contrast
}

/** CSS variables for the colours and fonts that differ from the built-in look. Empty when nothing is set. */
export function themeCss(th: Theme) {
  const c = th.colours;
  const all: string[] = [];
  if (c.header) all.push(`--head:${c.header};--head-ink:${inkFor(c.header)}`);
  if (c.button) all.push(`--btn:${c.button};--btn-ink:${inkFor(c.button)}`);
  if (c.offer) all.push(`--offer:${c.offer};--offer-ink:${inkFor(c.offer)}`);
  if (c.sale) all.push(`--sale:${c.sale};--sale-ink:${inkFor(c.sale)}`);
  if (th.headFont !== "barlow") all.push(`--font-head:${FONTS[th.headFont].css}`);
  if (th.bodyFont !== "inter") all.push(`--font-body:${FONTS[th.bodyFont].css}`);
  // Page background and text apply in light mode only: phones set to dark mode keep the store's dark look,
  // so a light background never ends up under the dark mode's light text.
  const light: string[] = [];
  if (c.bg) light.push(`--bg:${c.bg}`);
  if (c.text) light.push(`--ink:${c.text}`);
  return (all.length ? `:root{${all.join(";")}}` : "") + (light.length ? `@media (prefers-color-scheme: light){:root{${light.join(";")}}}` : "");
}

/** Store pages that go in the footer's Help column rather than the Nimova column. */
const HELP_PAGES = new Set(["contact", "faq", "shipping-and-delivery", "returns-and-exchanges", "accessibility-statement", "product-safety"]);
/** Today's footer wording for the pages it always linked to. */
const FOOTER_LABEL: Record<string, string> = { "about-us": "About us", "how-we-develop-our-products": "How we make our products", contact: "Contact us", faq: "FAQs" };

/** The footer's link columns when the Theme page hasn't customised them: today's footer, with its store page links
 * taken from the store pages ticked "show in footer", in their order. */
export async function defaultFooter(): Promise<FooterColumn[]> {
  let pages: { handle: string; title: string }[] = [];
  try {
    pages = await db().select({ handle: t.pages.handle, title: t.pages.title }).from(t.pages)
      .where(eq(t.pages.showInFooter, true)).orderBy(asc(t.pages.sortOrder), asc(t.pages.title))
      .then((rows) => rows.filter((p) => !p.handle.startsWith("policy-")));
    const pub = await db().select({ handle: t.pages.handle }).from(t.pages).where(eq(t.pages.published, true));
    const live = new Set(pub.map((p) => p.handle));
    pages = pages.filter((p) => live.has(p.handle));
  } catch (e) {
    console.error("footer pages read failed", e);
  }
  const link = (p: { handle: string; title: string }) => ({ label: FOOTER_LABEL[p.handle] ?? p.title, href: `/pages/${p.handle}` });
  return [
    { title: "Shop", links: [
      { label: "All products", href: "/collections/all" },
      { label: "Weaning set", href: "/products/mealtime-starter-set" },
      { label: "Suction bowls", href: "/products/3-in-1-baby-bowl" },
      { label: "Spoon & fork", href: "/products/firsthold-spoon-fork" },
    ] },
    { title: "Nimova", links: [
      ...pages.filter((p) => !HELP_PAGES.has(p.handle)).map(link),
      { label: "Journal", href: "/blogs/news" },
      { label: "My account", href: "/account" },
    ] },
    { title: "Help", links: [
      ...pages.filter((p) => HELP_PAGES.has(p.handle)).map(link),
      { label: "Shipping", href: "/policies/shipping-policy" },
      { label: "Returns and refunds", href: "/policies/refund-policy" },
      { label: "care@nimovababy.com", href: "mailto:care@nimovababy.com" },
    ] },
  ];
}

/** Google Analytics and Meta pixel IDs. Both empty by default, and nothing loads until a shopper accepts cookies. */
export type Analytics = { ga4: string; metaPixel: string };
export const okGa4 = (v: string) => /^G-[A-Z0-9]{4,15}$/.test(v);
export const okPixel = (v: string) => /^\d{6,20}$/.test(v);
export async function getAnalytics(): Promise<Analytics> {
  try {
    const [row] = await db().select().from(t.storeSettings).where(eq(t.storeSettings.key, "analytics"));
    const v = (row?.value ?? {}) as Record<string, unknown>;
    const ga4 = str(v.ga4, 20).toUpperCase(), metaPixel = str(v.metaPixel, 20);
    return { ga4: okGa4(ga4) ? ga4 : "", metaPixel: okPixel(metaPixel) ? metaPixel : "" };
  } catch {
    return { ga4: "", metaPixel: "" };
  }
}
