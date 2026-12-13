import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";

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
    ...loose.map((code) => ({ code, name: "", country: null, city: null, address: null, contact: null, active: true, createdAt: null, setUp: false })),
  ];
}

export const warehouseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, "Codes use 2 to 20 letters, numbers and dashes, like DXB-01"),
  name: z.string().trim().min(1, "Add a name").max(80),
  country: z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/, "Country is 2 letters, like AE").transform((v) => v || null),
  city: z.string().trim().max(80).transform((v) => v || null),
  address: z.string().trim().max(300).transform((v) => v || null),
  contact: z.string().trim().max(120).transform((v) => v || null),
  active: z.boolean(),
});

export async function saveWarehouse(raw: z.input<typeof warehouseSchema>) {
  const w = warehouseSchema.parse(raw);
  await db().insert(t.warehouses).values(w).onConflictDoUpdate({
    target: t.warehouses.code, set: { name: w.name, country: w.country, city: w.city, address: w.address, contact: w.contact, active: w.active },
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

/** Takes shipped items out of stock on hand (never below 0). */
export async function takeShipped(orderId: number, orderNumber: string, warehouseCode: string | null) {
  if (!warehouseCode) return;
  const items = await db().select().from(t.orderItems).where(eq(t.orderItems.orderId, orderId));
  for (const it of items) {
    if (!it.productId) continue;
    const [cur] = await db().select().from(t.inventory).where(and(eq(t.inventory.productId, it.productId), eq(t.inventory.warehouseCode, warehouseCode)));
    const before = cur?.onHand ?? 0;
    const after = Math.max(0, before - it.quantity);
    await db().insert(t.inventory).values({ productId: it.productId, warehouseCode, onHand: after })
      .onConflictDoUpdate({ target: [t.inventory.productId, t.inventory.warehouseCode], set: { onHand: after } });
    await db().insert(t.stockMoves).values({ productId: it.productId, warehouseCode, change: after - before, after, reason: `Shipped ${orderNumber}` });
  }
}

/** Every product with on hand, held for open orders, and free to sell, per warehouse. */
export async function stockGrid() {
  const [products, stock, held, whs] = await Promise.all([
    db().select({ id: t.products.id, title: t.products.title, sku: t.products.sku, handle: t.products.handle, status: t.products.status })
      .from(t.products).where(inArray(t.products.status, ["active", "draft"])).orderBy(asc(t.products.sortOrder), asc(t.products.title)),
    db().select().from(t.inventory),
    db().select({ productId: t.orderItems.productId, w: t.orders.warehouseCode, qty: sql<number>`sum(${t.orderItems.quantity})::int` })
      .from(t.orderItems).innerJoin(t.orders, eq(t.orders.id, t.orderItems.orderId))
      .where(inArray(t.orders.status, [...OPEN])).groupBy(t.orderItems.productId, t.orders.warehouseCode),
    listWarehouses(),
  ]);
  const codes = whs.filter((w) => w.active).map((w) => w.code);
  const cell = (pid: number, w: string) => {
    const onHand = stock.find((s) => s.productId === pid && s.warehouseCode === w)?.onHand ?? 0;
    const hold = held.find((h) => h.productId === pid && h.w === w)?.qty ?? 0;
    return { onHand, held: hold, free: onHand - hold };
  };
  const names = Object.fromEntries(whs.filter((w) => w.active).map((w) => [w.code, [w.name, w.city].filter(Boolean).join(", ")]));
  return { warehouses: codes, names, rows: products.map((p) => ({ ...p, cells: Object.fromEntries(codes.map((w) => [w, cell(p.id, w)])) })) };
}

export async function recentMoves(limit = 50) {
  return db().select({ id: t.stockMoves.id, at: t.stockMoves.createdAt, title: t.products.title, sku: t.products.sku, w: t.stockMoves.warehouseCode, change: t.stockMoves.change, after: t.stockMoves.after, reason: t.stockMoves.reason })
    .from(t.stockMoves).innerJoin(t.products, eq(t.products.id, t.stockMoves.productId))
    .orderBy(sql`${t.stockMoves.id} desc`).limit(limit);
}
