// One-time content changes from the store review of 14 Dec 2026 (pages, footer, redirects, blog spacing).
// Runs on each Vercel build but each step only happens once (a store_settings row marks it done), so later edits
// made in the admin are never undone. A step that fails is logged and the build carries on.
import { asc, eq, sql } from "drizzle-orm";
import { db, t } from "./index";
import { logSystem } from "./activity";
import { tidyHtml } from "../lib/html";

const EMAIL = '<a href="mailto:care@nimovababy.com">care@nimovababy.com</a>';

async function once(mark: string, step: () => Promise<string>) {
  const d = db();
  const [done] = await d.select({ key: t.storeSettings.key }).from(t.storeSettings).where(sql`${t.storeSettings.key} = ${mark}`);
  if (done) { console.log(`[content] ${mark}: done before.`); return; }
  try {
    console.log(`[content] ${mark}: ${await step()}`);
    await d.insert(t.storeSettings).values({ key: mark, value: true, updatedBy: "build" }).onConflictDoNothing();
  } catch (e) {
    console.error(`[content] ${mark} skipped (store still builds):`, e instanceof Error ? e.message : e);
  }
}

/** The footer's store page links now come from the pages list: tick the four it always linked to, in today's order. */
async function footerPages() {
  const d = db();
  const order = ["about-us", "how-we-develop-our-products", "contact", "faq"];
  const site = (await d.select().from(t.pages).orderBy(asc(t.pages.title))).filter((p) => !p.handle.startsWith("policy-"));
  let n = 0;
  for (const p of site) {
    const i = order.indexOf(p.handle);
    await d.update(t.pages).set(i >= 0 ? { showInFooter: true, sortOrder: (i + 1) * 10 } : { sortOrder: 100 + n++ * 10 }).where(eq(t.pages.handle, p.handle));
  }
  const ticked = site.filter((p) => order.includes(p.handle)).map((p) => p.handle);
  await logSystem({ area: "pages", action: "edited", entity: "Footer pages", summary: `Build script: footer links now follow Store pages; ticked ${ticked.join(", ") || "none"}`, after: { inFooter: ticked } });
  return `ticked ${ticked.join(", ") || "none"}`;
}

/** Shopify's misspelt /pages/privacy-polices becomes /pages/privacy-policies. The old address redirects (see seedRedirects). */
async function renamePrivacy() {
  const d = db();
  const [old] = await d.select().from(t.pages).where(eq(t.pages.handle, "privacy-polices"));
  const [neu] = await d.select().from(t.pages).where(eq(t.pages.handle, "privacy-policies"));
  if (!old) return "no privacy-polices page, nothing renamed";
  if (neu) return "privacy-policies already exists, left both as they are";
  await d.update(t.pages).set({ handle: "privacy-policies" }).where(eq(t.pages.handle, "privacy-polices"));
  await logSystem({ area: "pages", action: "edited", entity: "/pages/privacy-policies", summary: "Build script: renamed /pages/privacy-polices to /pages/privacy-policies (the old address redirects)",
    before: { handle: "privacy-polices" }, after: { handle: "privacy-policies" } });
  return "renamed privacy-polices to privacy-policies";
}

/** Old addresses with a clear new home. Each only takes effect when the old address has no page of its own. */
async function seedRedirects() {
  const d = db();
  const rows = [
    { fromPath: "/pages/privacy-polices", toPath: "/pages/privacy-policies", note: "Shopify page with a misspelt address, renamed" },
    { fromPath: "/pages/shipping", toPath: "/policies/shipping-policy", note: "Common Shopify page address" },
    { fromPath: "/pages/shipping-policy", toPath: "/policies/shipping-policy", note: "Common Shopify page address" },
    { fromPath: "/pages/refund-policy", toPath: "/policies/refund-policy", note: "Common Shopify page address" },
    { fromPath: "/pages/privacy-policy", toPath: "/policies/privacy-policy", note: "Common Shopify page address" },
    { fromPath: "/pages/terms-of-service", toPath: "/policies/terms-of-service", note: "Common Shopify page address" },
  ];
  const added = await d.insert(t.redirects).values(rows.map((r) => ({ ...r, createdBy: "system" }))).onConflictDoNothing().returning({ from: t.redirects.fromPath });
  if (added.length) await logSystem({ area: "pages", action: "added", entity: "Redirects", summary: `Build script: added ${added.length} redirects for old Shopify addresses`, after: { redirects: added.map((a) => a.from) } });
  return `added ${added.length} redirects`;
}

/** Empty paragraphs and runs of line breaks in posts (mostly from pasted text) are taken out of the saved text. */
async function cleanPosts() {
  const d = db();
  const posts = await d.select({ id: t.posts.id, handle: t.posts.handle, body: t.posts.bodyHtml }).from(t.posts);
  const changed: string[] = [];
  for (const p of posts) {
    if (!p.body) continue;
    const next = tidyHtml(p.body);
    if (next !== p.body) { await d.update(t.posts).set({ bodyHtml: next }).where(eq(t.posts.id, p.id)); changed.push(p.handle); }
  }
  if (changed.length) await logSystem({ area: "journal", action: "edited", entity: "Posts", summary: `Build script: removed empty lines from ${changed.length} posts`, after: { posts: changed } });
  return `tidied ${changed.length} of ${posts.length} posts`;
}

/** Four new store pages, saved as drafts for the team to check and publish. Facts nobody has given us yet are marked [to confirm]. */
async function draftPages() {
  const d = db();
  const [refund] = await d.select().from(t.pages).where(eq(t.pages.handle, "policy-refund-policy"));
  const refundText = refund ? tidyHtml(refund.bodyHtml) : "";
  const returns = refundText
    ? `<p>How returns and exchanges work at Nimova, taken from our <a href="/policies/refund-policy">returns and refunds policy</a>. If anything here ever differs from the policy, the policy applies.</p>
${refundText}
${/exchang/i.test(refundText) ? "" : "<h2>Exchanges</h2>\n<p>[to confirm: whether we offer exchanges, for example for another colour, and how they work. The returns policy doesn't say.]</p>"}
<h2>Questions</h2>
<p>Email us at ${EMAIL} with your order number. [to confirm: the steps to start a return, if the policy above doesn't give them.]</p>`
    : `<p>[to confirm: no returns and refunds policy was found when this page was made. Copy what it says here before publishing.]</p>
<h2>Exchanges</h2>
<p>[to confirm: whether we offer exchanges and how they work.]</p>
<h2>Questions</h2>
<p>Email us at ${EMAIL} with your order number.</p>`;
  const pages = [
    { handle: "shipping-and-delivery", title: "Shipping and delivery", sortOrder: 50, body: `<p>What delivery costs and how long it takes where you are. The table below comes straight from our delivery settings, so it's always up to date.</p>
<h2>Delivery fees and times</h2>
<p>[[delivery-rates]]</p>
<p>Delivery times are in working days and are estimates. Your delivery fee and estimate are also shown in your cart and at checkout before you place your order.</p>
<h2>Order cut-off</h2>
<p>Orders placed before [to confirm: cut-off time, UAE time] on a working day are packed the same day. Orders placed later, or on a day off, are packed on the next working day. [to confirm: which days are working days]</p>
<h2>Public holidays and busy periods</h2>
<p>Deliveries can take longer around public holidays and big sale days. [to confirm: any holiday dates or delivery changes to list here]</p>
<h2>Cash on delivery</h2>
<p>Where the table shows cash on delivery, you can pay the courier in cash when your order arrives. Any cash on delivery fee is shown at checkout.</p>
<h2>Tracking your order</h2>
<p>We email you when your order ships, with the courier's tracking link where the courier provides one. You can also follow your order in <a href="/account">My account</a>.</p>
<h2>Questions</h2>
<p>Email us at ${EMAIL}. The full terms are in our <a href="/policies/shipping-policy">shipping policy</a>.</p>` },
    { handle: "returns-and-exchanges", title: "Returns and exchanges", sortOrder: 60, body: returns },
    { handle: "accessibility-statement", title: "Accessibility statement", sortOrder: 70, body: `<p>We want everyone to be able to shop at nimovababy.com, including people who use a screen reader, keyboard, zoom or other assistive tools.</p>
<h2>What we do</h2>
<ul>
<li>The store works on phones, tablets and computers.</li>
<li>Links, buttons and forms can be used with a keyboard, and the item in focus is clearly outlined.</li>
<li>Product pictures have text descriptions.</li>
<li>The store follows your device's settings for less motion and for dark mode.</li>
</ul>
<h2>The standard we aim for</h2>
<p>[to confirm: the standard to name, for example the Web Content Accessibility Guidelines (WCAG) 2.1 level AA, and whether the store has been checked against it]</p>
<h2>Known gaps</h2>
<p>[to confirm: any parts of the store that are hard to use with assistive tools, and when they'll be fixed]</p>
<h2>Tell us about a problem</h2>
<p>If something on the store is hard to use, or you'd like help placing an order, email us at ${EMAIL}. [to confirm: how quickly we reply]</p>
<p>[to confirm: date this statement was last reviewed]</p>` },
    { handle: "product-safety", title: "Product safety", sortOrder: 80, body: `<p>Our products are made for babies and young children, so safety comes first. This page covers how our products are checked and how to use them safely.</p>
<h2>Materials and testing</h2>
<p>[to confirm: the materials each product is made from, and the tests or certificates it has passed, with the standard and the testing lab]</p>
<h2>Using our products safely</h2>
<ul>
<li>Always stay with your child while they eat or use any feeding product.</li>
<li>Check each product before every use, and stop using it if it's damaged or worn.</li>
<li>Follow the cleaning and care instructions that come with each product.</li>
<li>Keep packaging and small parts away from young children.</li>
<li>[to confirm: warnings for each product, such as microwave, dishwasher, freezer and heat limits]</li>
</ul>
<h2>Safety notices and recalls</h2>
<p>[to confirm: any current safety notices or recalls, and how we would tell customers about one]</p>
<h2>Report a concern</h2>
<p>If you have a safety concern about a Nimova product, stop using it and email us at ${EMAIL} with your order number and, if you can, a photo.</p>` },
  ];
  const added: string[] = [];
  for (const p of pages) {
    const [had] = await d.select({ handle: t.pages.handle }).from(t.pages).where(eq(t.pages.handle, p.handle));
    if (had) continue;
    // Drafts: hidden from the shop, the footer and the sitemap until someone publishes them. Ticked for the footer,
    // so they appear there once published.
    await d.insert(t.pages).values({ handle: p.handle, title: p.title, bodyHtml: p.body, published: false, showInFooter: true, sortOrder: p.sortOrder, updatedAt: new Date() });
    added.push(p.handle);
  }
  if (added.length) await logSystem({ area: "pages", action: "added", entity: "Draft pages", summary: `Build script: added draft pages ${added.join(", ")} (not published)`, after: { drafts: added } });
  return `added drafts ${added.join(", ") || "none"}`;
}

async function main() {
  try { process.loadEnvFile(".env.local"); } catch { /* use the shell's environment */ }
  await once("footer_pages_dec20", footerPages);
  await once("privacy_policies_rename_dec20", renamePrivacy);
  await once("redirects_seed_dec20", seedRedirects);
  await once("posts_blank_lines_dec20", cleanPosts);
  await once("draft_pages_dec20", draftPages);
}

main().then(() => process.exit(0), (e) => { console.error("[content] skipped (store still builds):", e instanceof Error ? e.message : e); process.exit(0); });
