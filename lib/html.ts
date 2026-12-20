// Keeps only plain article formatting from pasted or imported HTML: headings, paragraphs, lists, tables, links and pictures.
// Everything else (scripts, styles, event handlers, classes, inline styles, iframes) is dropped.
const TAGS = new Set(["p", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "b", "i", "a", "img", "table", "thead", "tbody", "tr", "th", "td", "blockquote", "br", "hr"]);
const VOID = new Set(["img", "br", "hr"]);
const okLink = (u: string) => /^(https:\/\/|\/(?!\/)|mailto:|#)/i.test(u);
const okSrc = (u: string) => /^(https:\/\/|\/(?!\/))/i.test(u);
const esc = (s: string) => s.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function attr(raw: string, name: string): string {
  const m = raw.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
}

export function cleanHtml(input: string): string {
  let s = input.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|object|embed|noscript|template|svg|math)\b[\s\S]*?<\/\1\s*>/gi, "");
  s = s.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g, (_all, close: string, tagRaw: string, rest: string) => {
    let tag = tagRaw.toLowerCase();
    if (!TAGS.has(tag)) return "";
    if (tag === "b") tag = "strong";
    if (tag === "i") tag = "em";
    if (close) return VOID.has(tag) ? "" : `</${tag}>`;
    if (tag === "a") {
      const href = attr(rest, "href");
      if (!okLink(href)) return "<a>";
      const ext = /^https:\/\//i.test(href) && !/^https:\/\/(www\.)?nimovababy\.com/i.test(href);
      return `<a href="${esc(href)}"${ext ? ' rel="noopener" target="_blank"' : ""}>`;
    }
    if (tag === "img") {
      const src = attr(rest, "src");
      return okSrc(src) ? `<img src="${esc(src)}" alt="${esc(attr(rest, "alt"))}" loading="lazy">` : "";
    }
    return `<${tag}>`;
  });
  return tidyHtml(s);
}

// Drops the empty lines that editors leave behind (<p>&nbsp;</p>, <p><br></p>, empty tags, runs of <br>), which show
// as big gaps. Tags may still carry attributes here (posts copied from Shopify), so those are matched too.
export function tidyHtml(html: string): string {
  const br = "<br\\b[^>]*>";
  const blank = `(?:\\s|&nbsp;|&#160;|&#xa0;|\u00a0|${br})*`;
  const empty = new RegExp(`<(p|h2|h3|h4|strong|em|b|i|u|li|blockquote|span|div)(?:\\s[^>]*)?>${blank}<\\/\\1\\s*>`, "gi");
  let s = html;
  for (let i = 0; i < 3; i++) s = s.replace(empty, "");
  s = s.replace(/(<br\b[^>]*>\s*){2,}/gi, "<br>").replace(/(<p(?:\s[^>]*)?>)\s*<br\b[^>]*>/gi, "$1").replace(/<br\b[^>]*>\s*<\/p>/gi, "</p>")
    .replace(/(<\/(?:p|h2|h3|h4|ul|ol|blockquote|table)>)\s*(?:<br\b[^>]*>\s*)+/gi, "$1") // stray line breaks between paragraphs
    .replace(/^\s*(?:<br\b[^>]*>\s*)+|(?:\s*<br\b[^>]*>)+\s*$/gi, "");
  return s.trim();
}
