# Nimova store

Nimova's own storefront, replacing Shopify at nimovababy.com. Next.js on Vercel, Postgres on Neon, payments by Stripe.

The admin lives at /admin. It has orders today: an order list by stage, an order page that moves orders through confirmed, packed, shipped and delivered (or cancelled and returned), emails the customer at each step that matters, records cash collected for cash on delivery, and prints an invoice, a packing slip and a shipping label with a barcode. Catalog upload, banners and page blocks, countries, delivery times and warehouse codes come next, and can move into Atlas later since they write to the same database.

To open the admin, set ADMIN_PASSWORD in Vercel (12 characters or more) and redeploy. Sign in at /admin with no email and that password, then add teammates under Team. Each gets a one-time setup link (72 hours) and their own password. Roles: Owner (everything), Manager (orders, products, home page, countries), Operations (orders only).

For image uploads, connect a Blob store in the Vercel project's Storage tab. Reviews: the Reviews tab holds reviews with words or photos until someone approves them (star-only ratings go live on their own), shows the private delivery and shopping scores, and has the switch for the review request email (off by default). Products can be added one by one, or in bulk from a Shopify product export or the store's own CSV template (Products > Import). To run the admin on its own address, add that domain to the Vercel project and set ADMIN_HOST to it. The live admin is at stores.talaabrands.team (a DNS-only CNAME in Cloudflare pointing at Vercel). Set SELLER_NAME, SELLER_ADDRESS, and SELLER_TRN and VAT_RATE if you are VAT registered, so invoices and labels show the right details.

## What's here

| Shoppers see | Where |
|---|---|
| Home page built from blocks (hero, product rail, banners, values, journal, coming soon) | `app/page.tsx`, `components/blocks.tsx`, table `cms_blocks` |
| Shop with age filter, product pages | `/collections/all`, `/products/<handle>` (same URLs as Shopify) |
| Blog list and posts | `/blogs/news`, `/blogs/news/<handle>` |
| About Us, Contact | `/pages/about-us`, `/pages/contact` |
| Country picker: prices, delivery window, delivery fee, free-delivery threshold, cash on delivery | table `countries`, `product_prices` |
| Cart and checkout: card, Apple Pay, Google Pay (Stripe Payment Element), cash on delivery | `/cart`, `/checkout`, `app/api/checkout` |
| Order confirmation page and email | `/orders/<id>?t=<token>`, `lib/email.ts` |
| My account: sign in with an emailed 6-digit code, orders with their stages | `/account` |
| Ratings and reviews on product pages (breakdown, photos, sort and filter, helpful votes); review form for delivered orders, with private delivery and shopping feedback | `/products/<handle>#reviews`, `/review/<orderId>?t=<token>`, `lib/reviews.ts`, tables `reviews`, `order_feedback` |

Prices are always worked out again on the server from the database, so a changed cart in the browser can't change what is charged. An order paid by card only counts as placed once Stripe's webhook says the payment went through.

## Starting content

`db/seed-data.ts` holds the 4 products, 16 posts, About Us and the home page blocks copied from Shopify on 12 Dec 2026. Only one post has its full text so far; the rest move over in the content import. **Prices outside AED, and every delivery setting, are samples** to replace.

## Set up the test site

1. **Vercel:** Add New > Project, import `rktalaa/nimova-store`. Framework: Next.js. Don't add a domain yet; it runs on its `*.vercel.app` address.
2. **Neon:** in the Vercel project, Storage > Neon > create a database. That adds `DATABASE_URL`.
3. **Stripe (test mode):** switch to the sandbox first (account menu > Switch to sandbox), then Developers > API keys. In Vercel > Settings > Environment Variables, add `STRIPE_SECRET_KEY` (sk_test_…) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` or `STRIPE_PUBLISHABLE_KEY` (pk_test_…).
4. **Webhook:** Stripe > Developers > Webhooks > Add endpoint `https://<your-test-address>/api/stripe/webhook`, events `payment_intent.succeeded` and `payment_intent.payment_failed`. Add its signing secret as `STRIPE_WEBHOOK_SECRET`.
5. Add `SESSION_SECRET` (any long random text), `SHOW_LOGIN_CODE=true` and `NEXT_PUBLIC_SITE_URL=https://<your-test-address>`. Redeploy.
6. **Tables and content:** each Vercel build runs `vercel-build`, which updates the tables (`drizzle-kit push --force`) and loads the starting content into an empty database. To do it by hand instead: `npm install`, `npx vercel env pull .env.local`, `npm run db:push`, `npm run db:seed`.

Test card: 4242 4242 4242 4242, any future date, any CVC. Apple Pay shows in Safari on an Apple device once the test address is added in Stripe under Settings > Payment method domains.

Without `RESEND_API_KEY`, emails are written to the Vercel function log instead of being sent.

## Before going live (not done)

- Real prices and delivery settings per country, and stock per warehouse.
- Full blog text and images moved to Vercel Blob, 301s checked for every old Shopify URL.
- Stripe live keys (they stay blocked until `ALLOW_LIVE_PAYMENTS=true` is set in Vercel), Apple Pay domain on nimovababy.com and www, Resend with the nimovababy.com sending domain.
- Card payments only show when both Stripe keys are from the same mode (both test or both live). `/api/health` shows `keysMatch` and `cardsOn`. The live webhook must point at `https://www.nimovababy.com/api/stripe/webhook` (www, because the bare domain redirects and Stripe doesn't follow redirects). If a webhook is late, the order page asks Stripe directly when the shopper lands on it.
- Swap `drizzle-kit push --force` in the build for checked migrations, so a schema change can't drop live data.
- Domain moved from Shopify to Vercel, only on Raman's yes.
