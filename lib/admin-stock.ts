import { and, asc, desc, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { getSetting } from "./settings";

export class StockError extends Error {}

/** Orders that still need stock from a warehouse: placed, confirmed or packed. */
const OPEN = ["placed", "confirmed", "packed"] as const;

/** Warehouses from the table, plus any code that countries or stock already use but nobody has set up yet. */
export async function listWarehouses() {
  const [rows, fromCountries, fromStock] = await Promise.all([
    db().select().from(t.warehouses).orderBy(asc(t.warehouses.code)),
    db().selectDistinct({ w: t.countries.warehouseCode }).from(t.countries),
    db().selectDistinct({ w: t.inventory.warehouseCode }).from(t.inventory),
  ]);
  const known = new Set(rows.map((r) => r.code));
  const loose = [...new Set([...fromCountries, ...fromStock].map((x) => x.w).filter((w): w is string => !!w && !known.has(w)))];
  return [
    ...rows.map((r) => ({ ...r, setUp: true })),
    ...loose.map((code) => ({ code, name: "", country: null, city: null, address: null, contact: null, cutoffTime: null, workingDays: [] as string[], active: true, createdAt: null, setUp: false })),
  ];
}

/** Days of the week, as stored for a warehouse's working days. */
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export const warehouseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, "Codes use 2 to 20 letters, numbers and dashes, like DXB-01"),
  name: z.string().trim().min(1, "Add a name").max(80),
  country: z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/, "Country is 2 letters, like AE").transform((v) => v || null),
  city: z.string().trim().max(80).transform((v) => v || null),
  address: z.string().trim().max(300).transform((v) => v || null),
  contact: z.string().trim().max(120).transform((v) => v || null),
  cutoffTime: z.string().trim().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/, "The cut-off is a time like 14:00").transform((v) => v || null),
  workingDays: z.array(z.enum(DAYS)).max(7),
  active: z.boolean(),
});

export async function saveWarehouse(raw: z.input<typeof warehouseSchema>) {
  const w = warehouseSchema.parse(raw);
  await db().insert(t.warehouses).values(w).onConflictDoUpdate({
    target: t.warehouses.code, set: { name: w.name, country: w.country, city: w.city, address: w.address, contact: w.contact, cutoffTime: w.cutoffTime, workingDays: w.workingDays, active: w.active },
  });
  return w.code;
}

/** Sets stock on hand to an exact number and logs the change. */
export async function setOnHand(productId: number, warehouseCode: string, onHand: number, reason: string) {
  const qty = Math.max(0, Math.round(onHand));
  const [cur] = await db().select().from(t.inventory).where(and(eq(t.inventory.productId, productId), eq(t.inventory.warehouseCode, warehouseCode)));
  const before = cur?.onHand ?? 0;
  if (before === qty) return false; // nothing to change (also skips writing a 0 where no row exists)
  await db().insert(t.inventory).values({ productId, warehouseCode, onHand: qty })
    .onConflictDoUpdate({ target: [t.inventory.productId, t.inventory.warehouseCode], set: { onHand: qty } });
  await db().insert(t.stockMoves).values({ productId, warehouseCode, change: qty - before, after: qty, reason });
  return true;
}

/** Order lines to change stock for: one per product, quantities added up. */
async function orderLines(orderId: number) {
  const items = await db().select().from(t.orderItems).where(eq(t.orderItems.orderId, orderId));
  const need = new Map<number, number>();
  for (const it of items) if (it.productId) need.set(it.productId, (need.get(it.productId) ?? 0) + it.quantity);
  return [...need];
}

/** Takes shipped items out of stock on hand (never below 0). The hold placed with the order ends at the same time. */
export async function takeShipped(orderId: number, orderNumber: string, warehouseCode: string | null) {
  if (!warehouseCode) return;
  for (const [productId, qty] of await orderLines(orderId)) {
    const [cur] = await db().select().from(t.inventory).where(and(eq(t.inventory.productId, productId), eq(t.inventory.warehouseCode, warehouseCode)));
    const before = cur?.onHand ?? 0;
    const after = Math.max(0, before - qty);
    await db().insert(t.inventory).values({ productId, warehouseCode, onHand: after })
      .onConflictDoUpdate({ target: [t.inventory.productId, t.inventory.warehouseCode], set: { onHand: after } });
    await db().insert(t.stockMoves).values({ productId, warehouseCode, change: after - before, heldChange: -qty, after, reason: `Shipped ${orderNumber}` });
  }
}

/** Logs that an open order no longer holds its stock (cancelled before it shipped). On hand doesn't change. */
export async function releaseHold(orderId: number, orderNumber: string, warehouseCode: string | null, why: string) {
  if (!warehouseCode) return;
  for (const [productId, qty] of await orderLines(orderId)) {
    const [cur] = await db().select().from(t.inventory).where(and(eq(t.inventory.productId, productId), eq(t.inventory.warehouseCode, warehouseCode)));
    await db().insert(t.stockMoves).values({ productId, warehouseCode, change: 0, heldChange: -qty, after: cur?.onHand ?? 0, reason: `${why} ${orderNumber}` });
  }
}

/** Puts a returned order's items back on the shelf. */
export async function restockReturn(orderId: number, orderNumber: string, warehouseCode: string | null) {
  if (!warehouseCode) return;
  for (const [productId, qty] of await orderLines(orderId)) {
    const [cur] = await db().select().from(t.inventory).where(and(eq(t.inventory.productId, productId), eq(t.inventory.warehouseCode, warehouseCode)));
    const after = (cur?.onHand ?? 0) + qty;
    await db().insert(t.inventory).values({ productId, warehouseCode, onHand: after })
      .onConflictDoUpdate({ target: [t.inventory.productId, t.inventory.warehouseCode], set: { onHand: after } });
    await db().insert(t.stockMoves).values({ productId, warehouseCode, change: qty, after, reason: `Returned ${orderNumber}, back in stock` });
  }
}

export type StockCell = { onHand: number; held: number; free: number };

/**
 * On hand, held for open orders, and free to sell, for every product in every warehouse that has stock, open orders or is in use.
 * Held is worked out from the orders themselves (placed, confirmed or packed), so it is always right even for orders placed
 * before the stock log existed.
 */
export async function stockByProduct() {
  const [stock, held, whs, def, products] = await Promise.all([
    db().select().from(t.inventory),
    db().select({ productId: t.orderItems.productId, w: t.orders.warehouseCode, qty: sql<number>`sum(${t.orderItems.quantity})::int` })
      .from(t.orderItems).innerJoin(t.orders, eq(t.orders.id, t.orderItems.orderId))
      .where(inArray(t.orders.status, [...OPEN])).groupBy(t.orderItems.productId, t.orders.warehouseCode),
    listWarehouses(),
    getSetting("low_stock_default"),
    db().select({ id: t.products.id, lowStockAt: t.products.lowStockAt }).from(t.products),
  ]);
  const codes = whs.filter((w) => w.active).map((w) => w.code);
  const cell = (pid: number, w: string): StockCell => {
    const onHand = stock.find((s) => s.productId === pid && s.warehouseCode === w)?.onHand ?? 0;
    const hold = Number(held.find((h) => h.productId === pid && h.w === w)?.qty ?? 0);
    return { onHand, held: hold, free: onHand - hold };
  };
  const names = Object.fromEntries(whs.filter((w) => w.active).map((w) => [w.code, [w.name, w.city].filter(Boolean).join(", ")]));
  const byId = new Map(products.map((p) => {
    const cells = Object.fromEntries(codes.map((w) => [w, cell(p.id, w)])) as Record<string, StockCell>;
    const all = Object.values(cells);
    const total = { onHand: all.reduce((a, c) => a + c.onHand, 0), held: all.reduce((a, c) => a + c.held, 0), free: all.reduce((a, c) => a + c.free, 0) };
    const lowAt = p.lowStockAt ?? def;
    return [p.id, { cells, total, lowAt, low: total.free <= lowAt }] as const;
  }));
  return { warehouses: codes, names, lowDefault: def, byId };
}

/** Every product with on hand, held for open orders, and free to sell, per warehouse. */
export async function stockGrid() {
  const [products, s] = await Promise.all([
    db().select({ id: t.products.id, title: t.products.title, sku: t.products.sku, handle: t.products.handle, status: t.products.status })
      .from(t.products).where(inArray(t.products.status, ["active", "draft"])).orderBy(asc(t.products.sortOrder), asc(t.products.title)),
    stockByProduct(),
  ]);
  return {
    warehouses: s.warehouses, names: s.names, lowDefault: s.lowDefault,
    rows: products.map((p) => ({ ...p, ...(s.byId.get(p.id) ?? { cells: {}, total: { onHand: 0, held: 0, free: 0 }, lowAt: s.lowDefault, low: true }) })),
  };
}

export type LedgerRow = { key: string; at: Date; title: string; sku: string; w: string; change: number; held: number; after: number | null; reason: string };

/**
 * The stock log: every change to stock on hand (counts, shipments, returns) and every hold an order placed or let go.
 * Holds made when an order comes in are read from the order's timeline, so checkout never has to write here.
 */
export async function stockLedger(opts: { limit?: number; productId?: number; warehouse?: string } = {}) {
  const limit = Math.min(500, opts.limit ?? 100);
  const mw: SQL[] = [];
  if (opts.productId) mw.push(eq(t.stockMoves.productId, opts.productId));
  if (opts.warehouse) mw.push(eq(t.stockMoves.warehouseCode, opts.warehouse));
  const moves = await db().select({ id: t.stockMoves.id, at: t.stockMoves.createdAt, title: t.products.title, sku: t.products.sku, w: t.stockMoves.warehouseCode,
    change: t.stockMoves.change, held: t.stockMoves.heldChange, after: t.stockMoves.after, reason: t.stockMoves.reason })
    .from(t.stockMoves).innerJoin(t.products, eq(t.products.id, t.stockMoves.productId))
    .where(mw.length ? and(...mw) : undefined).orderBy(desc(t.stockMoves.createdAt), desc(t.stockMoves.id)).limit(limit);
  // An order starts holding stock at its first "placed" line (later "placed" lines are notes made at that stage).
  // It holds in the warehouse it ships from now: moving an order moves its hold, with nothing else to log.
  const hw: SQL[] = [eq(t.orderEvents.status, "placed"), isNotNull(t.orders.warehouseCode), isNotNull(t.orderItems.productId),
    sql`${t.orderEvents.id} = (select min(e2.id) from order_events e2 where e2.order_id = ${t.orderEvents.orderId} and e2.status = 'placed')`];
  if (opts.productId) hw.push(eq(t.orderItems.productId, opts.productId));
  if (opts.warehouse) hw.push(eq(t.orders.warehouseCode, opts.warehouse));
  const holds = await db().select({ id: t.orderItems.id, at: t.orderEvents.createdAt, title: t.products.title, sku: t.products.sku, w: t.orders.warehouseCode,
    qty: t.orderItems.quantity, number: t.orders.number })
    .from(t.orderEvents).innerJoin(t.orders, eq(t.orders.id, t.orderEvents.orderId)).innerJoin(t.orderItems, eq(t.orderItems.orderId, t.orders.id))
    .innerJoin(t.products, eq(t.products.id, t.orderItems.productId))
    .where(and(...hw)).orderBy(desc(t.orderEvents.createdAt)).limit(limit);
  const rows: LedgerRow[] = [
    ...moves.map((m) => ({ key: `m${m.id}`, at: m.at, title: m.title, sku: m.sku, w: m.w, change: m.change, held: m.held, after: m.after, reason: m.reason })),
    ...holds.map((h) => ({ key: `h${h.id}`, at: h.at, title: h.title, sku: h.sku, w: h.w!, change: 0, held: h.qty, after: null, reason: `Held for ${h.number}` })),
  ];
  return rows.sort((a, b) => +b.at - +a.at).slice(0, limit);
}
