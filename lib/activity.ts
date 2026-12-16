import { desc, and, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, t } from "@/db";
import { writeActivity, type ActivityEntry } from "@/db/activity";
import type { Admin } from "@/lib/admin-auth";
import { money } from "@/lib/money";
import { refreshStore } from "@/lib/refresh-store";

/** Logs a change made by a signed-in admin, and clears the cached shop pages so the change shows at once. */
export function logActivity(who: Admin | { name: string; email?: string | null }, e: Omit<ActivityEntry, "actorName" | "actorEmail">) {
  refreshStore();
  return writeActivity({ ...e, actorName: who.name || who.email || "Owner", actorEmail: who.email || null });
}

/** The top-level fields that differ between two saved versions, for the log screen. */
export function changedFields(before: unknown, after: unknown): { field: string; from: unknown; to: unknown }[] {
  const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isObj(before) || !isObj(after)) return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ field: "", from: before, to: after }];
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return keys.filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null)).map((k) => ({ field: k, from: before[k], to: after[k] }));
}

export const PAGE_SIZE = 50;
export async function activityPage(f: { area?: string; who?: string; q?: string; page?: number }) {
  const where: SQL[] = [];
  if (f.area) where.push(eq(t.activityLog.area, f.area));
  if (f.who) where.push(eq(t.activityLog.actorName, f.who));
  if (f.q) { const like = `%${f.q.replace(/[%_]/g, "")}%`; where.push(or(ilike(t.activityLog.summary, like), ilike(t.activityLog.entity, like))!); }
  const page = Math.max(1, f.page ?? 1);
  const rows = await db().select().from(t.activityLog).where(where.length ? and(...where) : undefined)
    .orderBy(desc(t.activityLog.at), desc(t.activityLog.id)).limit(PAGE_SIZE + 1).offset((page - 1) * PAGE_SIZE);
  const people = await db().selectDistinct({ name: t.activityLog.actorName }).from(t.activityLog).orderBy(t.activityLog.actorName);
  const areas = await db().selectDistinct({ area: t.activityLog.area }).from(t.activityLog).orderBy(t.activityLog.area);
  const [{ n }] = await db().select({ n: sql<number>`count(*)::int` }).from(t.activityLog);
  return { rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE, page, people: people.map((p) => p.name), areas: areas.map((a) => a.area), total: n };
}

/** A product as the log keeps it: its fields, prices in normal units, pictures and stock. */
export async function productSnapshot(id: number) {
  const [p] = await db().select().from(t.products).where(eq(t.products.id, id));
  if (!p) return undefined;
  const prices = await db().select().from(t.productPrices).where(eq(t.productPrices.productId, id));
  const images = await db().select().from(t.productImages).where(eq(t.productImages.productId, id)).orderBy(t.productImages.position);
  const stock = await db().select().from(t.inventory).where(eq(t.inventory.productId, id));
  const { id: _id, ...fields } = p;
  return {
    ...fields,
    prices: Object.fromEntries(prices.sort((a, b) => a.currency.localeCompare(b.currency)).map((x) => [x.currency,
      `${money(x.amount, x.currency)}${x.compareAt ? ` (was ${money(x.compareAt, x.currency)})` : ""}`])),
    images: images.map((i) => i.url),
    stock: Object.fromEntries(stock.map((s) => [s.warehouseCode, s.onHand])),
  };
}

/** A discount code as the log keeps it, with amounts in normal units. */
export async function discountSnapshot(by: { id?: number; code?: string }) {
  const [d] = await db().select().from(t.discounts).where(by.id ? eq(t.discounts.id, by.id) : eq(t.discounts.code, by.code ?? ""));
  if (!d) return undefined;
  const { id: _id, usedCount: _u, createdAt: _c, ...f } = d;
  return {
    ...f,
    value: f.kind === "fixed" && f.currency ? money(f.value, f.currency) : f.kind === "percent" ? `${f.value}%` : f.value,
    minSubtotal: f.minSubtotal != null && f.currency ? money(f.minSubtotal, f.currency) : f.minSubtotal,
  };
}
