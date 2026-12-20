import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";

export type Route = { warehouseCode: string; tatMinDays: number; tatMaxDays: number; priority: number };
type CountryLike = { code: string; warehouseCode: string | null; tatMinDays: number; tatMaxDays: number };

/** Orders that still need stock from a warehouse (same as lib/admin-stock.ts). */
const OPEN = ["placed", "confirmed", "packed"] as const;

/** Every country's warehouses, first choice first. */
export async function allRoutes() {
  return db().select().from(t.shipRoutes).orderBy(asc(t.shipRoutes.country), asc(t.shipRoutes.priority), asc(t.shipRoutes.warehouseCode));
}

/**
 * A country's warehouses with their delivery days, first choice first.
 * A country set up before routes existed falls back to its single warehouse and days.
 */
export async function routesFor(c: CountryLike): Promise<Route[]> {
  const rows = await db().select().from(t.shipRoutes).where(eq(t.shipRoutes.country, c.code)).orderBy(asc(t.shipRoutes.priority), asc(t.shipRoutes.warehouseCode));
  if (rows.length) return rows.map(({ warehouseCode, tatMinDays, tatMaxDays, priority }) => ({ warehouseCode, tatMinDays, tatMaxDays, priority }));
  return c.warehouseCode ? [{ warehouseCode: c.warehouseCode, tatMinDays: c.tatMinDays, tatMaxDays: c.tatMaxDays, priority: 1 }] : [];
}

/** Stock free to sell (on hand less what open orders hold) for these products in these warehouses. */
async function freeStock(productIds: number[], codes: string[]) {
  if (!productIds.length || !codes.length) return () => 0;
  const [stock, held] = await Promise.all([
    db().select().from(t.inventory).where(and(inArray(t.inventory.productId, productIds), inArray(t.inventory.warehouseCode, codes))),
    db().select({ productId: t.orderItems.productId, w: t.orders.warehouseCode, qty: sql<number>`sum(${t.orderItems.quantity})::int` })
      .from(t.orderItems).innerJoin(t.orders, eq(t.orders.id, t.orderItems.orderId))
      .where(and(inArray(t.orders.status, [...OPEN]), inArray(t.orderItems.productId, productIds), inArray(t.orders.warehouseCode, codes)))
      .groupBy(t.orderItems.productId, t.orders.warehouseCode),
  ]);
  return (pid: number, w: string) =>
    (stock.find((s) => s.productId === pid && s.warehouseCode === w)?.onHand ?? 0) - (held.find((h) => h.productId === pid && h.w === w)?.qty ?? 0);
}

/**
 * Free stock that can ship to a country, per product: the sum over its warehouses of what's left to sell there.
 * null means the country has no warehouse set up, so stock isn't tracked for it (the product isn't shown as sold out).
 */
export async function stockFor(c: CountryLike, productIds: number[]): Promise<Map<number, number> | null> {
  const routes = await routesFor(c);
  if (!routes.length) return null;
  const free = await freeStock(productIds, routes.map((r) => r.warehouseCode));
  return new Map(productIds.map((pid) => [pid, routes.reduce((a, r) => a + Math.max(0, free(pid, r.warehouseCode)), 0)]));
}

/**
 * Picks the warehouse for an order: the first one, by priority, with every item free to sell.
 * If none has it all, the first choice (the team can move the order, or restock).
 */
export async function pickRoute(c: CountryLike, lines: { productId: number; quantity: number }[]): Promise<Route | null> {
  const routes = await routesFor(c);
  if (routes.length <= 1) return routes[0] ?? null;
  const need = new Map<number, number>();
  for (const l of lines) need.set(l.productId, (need.get(l.productId) ?? 0) + l.quantity);
  const free = await freeStock([...need.keys()], routes.map((r) => r.warehouseCode));
  return routes.find((r) => [...need].every(([pid, q]) => free(pid, r.warehouseCode) >= q)) ?? routes[0];
}

export type StockState = { tracked: boolean; free: number; soldOut: boolean };

/**
 * Stock free to sell for a country, per product, added up over every warehouse that ships there.
 * A product only counts as sold out when the team has recorded stock for it in one of those warehouses at some
 * point (a stock move that added units) and none is free now. Products whose stock was never entered (the shop's
 * starting rows are 0) keep selling as before, because the team takes those orders today.
 */
export async function stockForCountry(c: CountryLike, productIds: number[]): Promise<Map<number, StockState>> {
  const out = new Map<number, StockState>();
  const ids = [...new Set(productIds)];
  const codes = (await routesFor(c)).map((r) => r.warehouseCode);
  if (!ids.length) return out;
  if (!codes.length) { for (const id of ids) out.set(id, { tracked: false, free: 0, soldOut: false }); return out; }
  const [free, received] = await Promise.all([
    freeStock(ids, codes),
    db().selectDistinct({ productId: t.stockMoves.productId }).from(t.stockMoves)
      .where(and(inArray(t.stockMoves.productId, ids), inArray(t.stockMoves.warehouseCode, codes), sql`${t.stockMoves.change} > 0`)),
  ]);
  for (const id of ids) {
    const tracked = received.some((r) => r.productId === id);
    const total = codes.reduce((a, w) => a + Math.max(0, free(id, w)), 0);
    out.set(id, { tracked, free: total, soldOut: tracked && total <= 0 });
  }
  return out;
}

/** Replaces a country's warehouses. Rows come in priority order. Keeps the country's own fields in step with the first choice. */
export async function saveRoutes(country: string, rows: Omit<Route, "priority">[]) {
  await db().delete(t.shipRoutes).where(eq(t.shipRoutes.country, country));
  if (rows.length) await db().insert(t.shipRoutes).values(rows.map((r, i) => ({ country, ...r, priority: i + 1 })));
  const first = rows[0];
  await db().update(t.countries)
    .set(first ? { warehouseCode: first.warehouseCode, tatMinDays: first.tatMinDays, tatMaxDays: first.tatMaxDays } : { warehouseCode: null })
    .where(eq(t.countries.code, country));
}
