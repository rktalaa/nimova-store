/** A short plain-text summary of some HTML, for a page's search description. */
export function plainSummary(html: string | null | undefined, max = 155) {
  const text = (html ?? "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ").trim();
  if (text.length <= max) return text || undefined;
  const cut = text.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : max).replace(/[,;:.\s]+$/, "") + "…";
}

/** A picture address made absolute, for share previews and structured data. */
export function absolute(url: string, base: string) {
  return url.startsWith("/") ? base + url : url;
}

/**
 * A product's title and description for search results: the ones set in the admin, else the title and the short line.
 * A search title from the admin is used exactly as typed (absolute), without " | nimova" added.
 */
export function productSeo(p: { title: string; lead: string | null; seoTitle?: string | null; seoDescription?: string | null }) {
  const custom = p.seoTitle?.trim();
  return { title: custom || p.title, pageTitle: custom ? { absolute: custom } : p.title, description: p.seoDescription?.trim() || p.lead || undefined };
}
