import {
  pgTable, text, integer, boolean, timestamp, jsonb, serial, primaryKey, uniqueIndex, index,
} from "drizzle-orm/pg-core";

/** Where the store sells, and how delivery works there. Edited from Atlas later. */
export const countries = pgTable("countries", {
  code: text("code").primaryKey(), // ISO 3166-1 alpha-2, e.g. AE
  name: text("name").notNull(),
  currency: text("currency").notNull(), // ISO 4217, e.g. AED
  enabled: boolean("enabled").notNull().default(false),
  warehouseCode: text("warehouse_code"),
  tatMinDays: integer("tat_min_days").notNull().default(1),
  tatMaxDays: integer("tat_max_days").notNull().default(3),
  shippingFee: integer("shipping_fee").notNull().default(0), // minor units
  freeShippingOver: integer("free_shipping_over"), // minor units, null = never free
  codEnabled: boolean("cod_enabled").notNull().default(false),
  codFee: integer("cod_fee").notNull().default(0), // minor units
  // Cash on delivery only while card payments are off; once Stripe is live the country becomes prepaid only.
  codUntilCards: boolean("cod_until_cards").notNull().default(false),
  // Card payments (Stripe) offered here, when Stripe is set up. On by default so nothing changes where cards already work.
  cardsEnabled: boolean("cards_enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  handle: text("handle").notNull().unique(), // keeps Shopify's URL: /products/<handle>
  sku: text("sku").notNull().unique(),
  title: text("title").notNull(),
  productType: text("product_type"),
  ageFrom: text("age_from"), // "4M+", "6M+"
  lead: text("lead"),
  points: jsonb("points").$type<string[]>().notNull().default([]),
  body: text("body"),
  weightGrams: integer("weight_grams"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("active"), // active | draft | archived
  sortOrder: integer("sort_order").notNull().default(0),
  videos: jsonb("videos").$type<string[]>().notNull().default([]), // mp4 links or YouTube/Vimeo pages, shown after the images
  // --- admin stream: stock alert, packed size and search fields ---
  lowStockAt: integer("low_stock_at"), // free stock at or below this is "low"; null = the store-wide default
  lengthMm: integer("length_mm"), // packed size, for couriers
  widthMm: integer("width_mm"),
  heightMm: integer("height_mm"),
  seoTitle: text("seo_title"), // search result title; empty = the product title
  seoDescription: text("seo_description"), // search result description; empty = the short line
  // --- end admin stream ---
  pairsWith: jsonb("pairs_with").$type<string[]>().notNull().default([]), // handles shown under "Pairs well with"; empty = the store picks
  sizeGuide: text("size_guide"), // optional guides shown in the product page's accordion, written by the team
  materials: text("materials"),
  care: text("care"),
  faq: jsonb("faq").$type<{ q: string; a: string }[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productImages = pgTable("product_images", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  alt: text("alt"),
  position: integer("position").notNull().default(0),
});

/** One price per product per currency (price lists). */
export const productPrices = pgTable("product_prices", {
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  currency: text("currency").notNull(),
  amount: integer("amount").notNull(), // minor units
  compareAt: integer("compare_at"),
}, (t) => [primaryKey({ columns: [t.productId, t.currency] })]);

/** Where stock is kept and shipped from. Countries point at one by code. */
export const warehouses = pgTable("warehouses", {
  code: text("code").primaryKey(), // e.g. DXB-01
  name: text("name").notNull(),
  country: text("country"), // 2 letters
  city: text("city"),
  address: text("address"),
  contact: text("contact"), // person or phone for the courier
  cutoffTime: text("cutoff_time"), // "14:00": orders in by then leave the same working day (Dubai time)
  workingDays: jsonb("working_days").$type<string[]>().notNull().default([]), // mon..sun; empty = not set
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Which warehouses ship to a country, with delivery days for that pair. Orders go to the first warehouse
 * (lowest priority number) that has every item free to sell, else to the first one.
 */
export const shipRoutes = pgTable("ship_routes", {
  country: text("country").notNull(),
  warehouseCode: text("warehouse_code").notNull(),
  tatMinDays: integer("tat_min_days").notNull().default(1),
  tatMaxDays: integer("tat_max_days").notNull().default(3),
  priority: integer("priority").notNull().default(1),
}, (t) => [primaryKey({ columns: [t.country, t.warehouseCode] })]);

/** Every change to stock on hand, so counts can be traced. */
export const stockMoves = pgTable("stock_moves", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  warehouseCode: text("warehouse_code").notNull(),
  change: integer("change").notNull(), // +5 received, -2 shipped
  heldChange: integer("held_change").notNull().default(0), // stock promised to open orders: +1 held, -1 released or shipped
  after: integer("after").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Stock per warehouse. */
export const inventory = pgTable("inventory", {
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  warehouseCode: text("warehouse_code").notNull(),
  onHand: integer("on_hand").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.productId, t.warehouseCode] })]);

export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  blog: text("blog").notNull().default("news"), // /blogs/<blog>/<handle>
  handle: text("handle").notNull(),
  title: text("title").notNull(),
  author: text("author"),
  summary: text("summary"),
  bodyHtml: text("body_html"),
  coverUrl: text("cover_url"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  tags: jsonb("tags").$type<string[]>().notNull().default([]), // topics, e.g. "weaning"; posts with a tag are listed at /blogs/<blog>/tagged/<tag>
  seoTitle: text("seo_title"), // for search results; empty = the post's title
  seoDescription: text("seo_description"), // empty = the summary
}, (t) => [uniqueIndex("posts_blog_handle").on(t.blog, t.handle)]);

/** Simple content pages: /pages/<handle>. */
export const pages = pgTable("pages", {
  handle: text("handle").primaryKey(),
  title: text("title").notNull(),
  bodyHtml: text("body_html").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }), // set when saved in the admin; shown as "Last updated" on policies
  published: boolean("published").notNull().default(true), // drafts are hidden from the shop, the footer and the sitemap
  sortOrder: integer("sort_order").notNull().default(0), // order of store pages in the footer
  showInFooter: boolean("show_in_footer").notNull().default(false), // store pages linked from the footer
  seoTitle: text("seo_title"), // for search results; empty = the page's title
  seoDescription: text("seo_description"), // empty = the start of the page's text
});

/** Old addresses that now live somewhere else. Used only when a shop address would otherwise be "not found". */
export const redirects = pgTable("redirects", {
  fromPath: text("from_path").primaryKey(), // e.g. /pages/privacy-polices (lower case, no trailing slash)
  toPath: text("to_path").notNull(), // e.g. /pages/privacy-policies, or an https:// address
  note: text("note"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The home page and other layouts are an ordered list of blocks.
 * country = null means every country; a row for a country overrides by position.
 */
export const cmsBlocks = pgTable("cms_blocks", {
  id: serial("id").primaryKey(),
  page: text("page").notNull().default("home"),
  country: text("country"),
  position: integer("position").notNull(),
  type: text("type").notNull(), // hero | products | banner | values | journal | soon | tiles
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  enabled: boolean("enabled").notNull().default(true),
  showFrom: timestamp("show_from", { withTimezone: true }), // empty = straight away
  showUntil: timestamp("show_until", { withTimezone: true }), // empty = no end
}, (t) => [index("cms_blocks_page").on(t.page, t.position)]);

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  phone: text("phone"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginCodes = pgTable("login_codes", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

export type OrderStatus =
  | "pending_payment" | "placed" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled" | "returned";

export type Address = {
  firstName: string; lastName: string; line1: string; line2?: string; city: string; region?: string;
  postcode?: string; country: string; phone: string;
};

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(), // NIM1004
  publicToken: text("public_token").notNull(), // lets the buyer open the confirmation page
  customerId: integer("customer_id").references(() => customers.id),
  email: text("email").notNull(),
  country: text("country").notNull(),
  currency: text("currency").notNull(),
  subtotal: integer("subtotal").notNull(),
  shipping: integer("shipping").notNull(),
  codFee: integer("cod_fee").notNull().default(0),
  total: integer("total").notNull(),
  paymentMethod: text("payment_method").notNull(), // stripe | cod
  paymentStatus: text("payment_status").notNull(), // pending | paid | failed | cod_due | cancelled | refunded
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  status: text("status").$type<OrderStatus>().notNull(),
  warehouseCode: text("warehouse_code"),
  tatMinDays: integer("tat_min_days"),
  tatMaxDays: integer("tat_max_days"),
  shippingAddress: jsonb("shipping_address").$type<Address>().notNull(),
  carrier: text("carrier"), // set when the order ships
  trackingNumber: text("tracking_number"),
  trackingUrl: text("tracking_url"),
  codCollectedAt: timestamp("cod_collected_at", { withTimezone: true }),
  discountCode: text("discount_code"),
  discount: integer("discount").notNull().default(0), // minor units, taken off the subtotal
  teamAlertedAt: timestamp("team_alerted_at", { withTimezone: true }), // last order alert to the team
  reviewRequestedAt: timestamp("review_requested_at", { withTimezone: true }), // when we asked the buyer for a review
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }), // when the buyer ticked "I agree to the terms" at checkout
  deliveryNote: text("delivery_note"), // the buyer's delivery instructions, e.g. "call on arrival"
  giftNote: text("gift_note"), // a message to put in the parcel
  isGift: boolean("is_gift").notNull().default(false), // gift: no invoice or prices in the box
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id),
  sku: text("sku").notNull(),
  title: text("title").notNull(),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
});

/** Every stage change, for the timeline in My account and in Atlas. */
export const orderEvents = pgTable("order_events", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Notes on an order. internal = the team only; customer = shown to the buyer on their order page. */
export const orderNotes = pgTable("order_notes", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("internal"), // internal | customer
  body: text("body").notNull(),
  byName: text("by_name"),
  byEmail: text("by_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("order_notes_order").on(t.orderId, t.createdAt)]);
/** Shoppers waiting for a sold-out product, emailed once when it is back (if back in stock emails are on). */
export const backInStock = pgTable("back_in_stock", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  country: text("country").notNull(), // the shop they were on, so the email waits for stock that ships there
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  notifiedAt: timestamp("notified_at", { withTimezone: true }), // empty while they wait
}, (t) => [uniqueIndex("back_in_stock_one").on(t.productId, t.email, t.country)]);

/** Newsletter list. A row with unsubscribedAt set means "no marketing emails" (newsletter, welcome, cart reminders). */
export const newsletter = pgTable("newsletter", {
  email: text("email").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
  welcomedAt: timestamp("welcomed_at", { withTimezone: true }), // the welcome email went out
});

/**
 * Checkouts started but not finished: saved when the shopper leaves the email box at checkout, only while
 * abandoned checkout emails are switched on. Placing an order removes the row; one reminder at most.
 */
export const checkoutDrafts = pgTable("checkout_drafts", {
  email: text("email").primaryKey(),
  country: text("country").notNull(),
  firstName: text("first_name"),
  items: jsonb("items").$type<{ handle: string; quantity: number }[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  remindedAt: timestamp("reminded_at", { withTimezone: true }),
});

/** People who can sign in to /admin. Owners manage the team; managers do everything else; ops handle orders only. */
export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull().default("ops"), // owner | member (manager and ops are older presets)
  areas: jsonb("areas").$type<string[]>(), // tabs a non-owner can open; null = the preset for their role
  passwordHash: text("password_hash"), // scrypt; empty until they open their setup link
  setupTokenHash: text("setup_token_hash"),
  setupExpiresAt: timestamp("setup_expires_at", { withTimezone: true }),
  sessionVersion: integer("session_version").notNull().default(1), // raised to sign them out everywhere
  disabled: boolean("disabled").notNull().default(false),
  lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Discount codes customers type at checkout. */
export const discounts = pgTable("discounts", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // stored upper case
  kind: text("kind").notNull(), // percent | fixed | free_shipping
  value: integer("value").notNull().default(0), // percent (1-100), or minor units for fixed
  currency: text("currency"), // needed for fixed amounts and a minimum order
  minSubtotal: integer("min_subtotal"), // minor units in currency
  countries: jsonb("countries").$type<string[]>().notNull().default([]), // empty = every country
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  usageLimit: integer("usage_limit"), // null = no limit
  usedCount: integer("used_count").notNull().default(0),
  oncePerEmail: boolean("once_per_email").notNull().default(false),
  firstOrderOnly: boolean("first_order_only").notNull().default(false), // only for an email and phone with no earlier order
  showOnSite: boolean("show_on_site").notNull().default(false), // shown in the offer strip at the top of the store
  siteText: text("site_text"), // the strip's words; empty = built from the code
  active: boolean("active").notNull().default(true),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Wording of each store email, edited in the admin. A missing row means the built-in default. */
export const emailTemplates = pgTable("email_templates", {
  key: text("key").primaryKey(),
  subject: text("subject").notNull(),
  heading: text("heading").notNull(),
  body: text("body").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by"),
});

/** Every email the store tried to send, for the send history on the Emails page. */
export const emailLog = pgTable("email_log", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  to: text("to").notNull(), // comma separated
  subject: text("subject").notNull(),
  template: text("template"), // order_confirmed, order_shipped, team_alert, test, ...
  status: text("status").notNull(), // sent | failed | not_sent (no email key)
  error: text("error"),
}, (t) => [index("email_log_at").on(t.at)]);

/** Pictures kept in the database, served at /media/<id>/<name>. Used when there is no Blob store,
 * and for pictures copied from the old Shopify store. `source` is the original link, so a copy runs once. */
export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  data: text("data").notNull(), // base64
  bytes: integer("bytes").notNull(),
  source: text("source").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Product reviews. Only buyers whose order was delivered can write one (or they come from the old Judge.me app).
 * A review with words or photos waits as "pending" until someone approves it in the admin; a star rating with
 * nothing else goes live straight away.
 */
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  email: text("email"),
  name: text("name").notNull(), // shown on the site, e.g. "Sara A."
  country: text("country"),
  rating: integer("rating").notNull(), // 1-5, the product overall
  quality: integer("quality"), // 1-5, product quality
  value: integer("value"), // 1-5, value for money
  recommend: boolean("recommend"),
  title: text("title"),
  body: text("body"),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  verified: boolean("verified").notNull().default(false), // bought and received through this store
  status: text("status").notNull().default("pending"), // pending | approved | rejected
  flags: jsonb("flags").$type<string[]>().notNull().default([]), // why it may need a closer look: link, phone, email, words
  rejectReason: text("reject_reason"),
  moderatedBy: text("moderated_by"),
  moderatedAt: timestamp("moderated_at", { withTimezone: true }),
  reply: text("reply"), // the store's public answer
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  helpful: integer("helpful").notNull().default(0),
  source: text("source").notNull().default("store"), // store | judgeme
  sourceId: text("source_id").unique(), // for imports, so they run once
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("reviews_product").on(t.productId, t.status),
  uniqueIndex("reviews_order_product").on(t.orderId, t.productId),
]);

/** One "helpful" per shopper per review. voter is a hash of the shopper's browser id. */
export const reviewVotes = pgTable("review_votes", {
  reviewId: integer("review_id").notNull().references(() => reviews.id, { onDelete: "cascade" }),
  voter: text("voter").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.reviewId, t.voter] })]);

/** How the order went: delivery and shopping, rated once per order. Only the team sees this. */
export const orderFeedback = pgTable("order_feedback", {
  orderId: integer("order_id").primaryKey().references(() => orders.id, { onDelete: "cascade" }),
  delivery: integer("delivery"), // 1-5
  shopping: integer("shopping"), // 1-5
  note: text("note"), // anything else they want the team to know
  handled: boolean("handled").notNull().default(false), // the team has looked at it
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Small store-wide switches edited in the admin. */
export const storeSettings = pgTable("store_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Activity log: one row for every change made in the admin (who, when, what, and the values before and after),
 * plus changes made by the build scripts, which show as "system". Rows are only ever added, never edited.
 */
export const activityLog = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actorEmail: text("actor_email"), // empty for the master owner key and for system
  actorName: text("actor_name").notNull(), // the person's name, or "system" for build scripts
  area: text("area").notNull(), // home, products, discounts, pages, journal, settings, team, inventory, warehouses, reviews, emails, orders, media, sign-in
  action: text("action").notNull(), // edited, added, deleted, moved, ...
  entity: text("entity"), // what was changed, e.g. "Home block #3 (hero)" or a product's web address
  summary: text("summary").notNull(),
  before: jsonb("before").$type<unknown>(),
  after: jsonb("after").$type<unknown>(),
}, (t) => [index("activity_log_at").on(t.at), index("activity_log_area").on(t.area, t.at)]);
