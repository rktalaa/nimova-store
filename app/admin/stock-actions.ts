"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { DAYS, saveWarehouse, setOnHand } from "@/lib/admin-stock";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { logActivity } from "@/lib/activity";
import { notifyBackInStock, waitingStock } from "@/lib/back-in-stock";
import { getSetting, setSetting } from "@/lib/settings";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);

export async function saveWarehouseAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("warehouses");
  const [had] = await db().select().from(t.warehouses).where(eq(t.warehouses.code, str(form, "code").toUpperCase()));
  try {
    const code = await saveWarehouse({
      code: str(form, "code"), name: str(form, "name"), country: str(form, "country"), city: str(form, "city"),
      address: str(form, "address"), contact: str(form, "contact"), active: form.get("active") === "on",
      cutoffTime: str(form, "cutoffTime"), workingDays: DAYS.filter((d) => form.getAll("days").includes(d)),
    });
    const [now] = await db().select().from(t.warehouses).where(eq(t.warehouses.code, code));
    await logActivity(me, { area: "warehouses", action: had ? "edited" : "added", entity: `Warehouse ${code}`, summary: `${had ? "Edited" : "Added"} warehouse ${code}`, before: had, after: now });
  } catch (e) {
    if (e instanceof z.ZodError) return e.issues.map((x) => x.message).join(" ");
    throw e;
  }
  revalidatePath("/admin", "layout");
  return "saved";
}

/** Saves the counts typed into the inventory grid. Only cells that changed are sent, named q:<productId>:<warehouse>. */
export async function saveCountsAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("inventory");
  const reason = str(form, "reason").slice(0, 120) || `Count by ${me.name}`;
  let changed = 0;
  const counts: { product: string; warehouse: string; from: number; to: number }[] = [];
  // Free stock where shoppers are waiting, before the change, so restocked products can be told about after it.
  const touched = [...new Set([...form.keys()].map((k) => /^q:(\d+):/.exec(k)?.[1]).filter(Boolean).map(Number))];
  const waiting = await waitingStock(touched).catch(() => new Map());
  for (const [k, v] of form.entries()) {
    const m = /^q:(\d+):([A-Z0-9-]{2,20})$/.exec(k);
    if (!m) continue;
    const raw = String(v).trim();
    if (raw === "") continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return `${raw} isn't a stock count. Use whole numbers from 0.`;
    const [cur] = await db().select({ onHand: t.inventory.onHand }).from(t.inventory).where(and(eq(t.inventory.productId, Number(m[1])), eq(t.inventory.warehouseCode, m[2])));
    if (await setOnHand(Number(m[1]), m[2], Math.round(n), reason === `Count by ${me.name}` ? reason : `${reason} (by ${me.name})`)) {
      changed++;
      const [p] = await db().select({ handle: t.products.handle }).from(t.products).where(eq(t.products.id, Number(m[1])));
      counts.push({ product: p?.handle ?? m[1], warehouse: m[2], from: cur?.onHand ?? 0, to: Math.round(n) });
    }
  }
  if (counts.length)
    await logActivity(me, { area: "inventory", action: "counted", entity: counts.length === 1 ? `${counts[0].product} at ${counts[0].warehouse}` : `${counts.length} stock counts`,
      summary: `Changed stock: ${counts.slice(0, 5).map((c) => `${c.product} at ${c.warehouse} ${c.from} to ${c.to}`).join("; ")}${counts.length > 5 ? `, and ${counts.length - 5} more` : ""}`,
      before: Object.fromEntries(counts.map((c) => [`${c.product} @ ${c.warehouse}`, c.from])), after: Object.fromEntries(counts.map((c) => [`${c.product} @ ${c.warehouse}`, c.to])) });
  if (changed) await notifyBackInStock(waiting);
  revalidatePath("/admin/inventory");
  return changed ? `saved:${changed}` : "saved:0";
}

/** The store-wide low stock line (free stock at or below it is marked low). */
export async function saveLowStockAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("inventory");
  const n = Number(str(form, "lowStock"));
  if (!Number.isInteger(n) || n < 0 || n > 100000) return "Use a whole number from 0.";
  const before = await getSetting("low_stock_default");
  if (before === n) return "saved";
  await setSetting("low_stock_default", n, me.name || me.email || "Owner");
  await logActivity(me, { area: "inventory", action: "edited", entity: "Low stock line", summary: `Set the low stock line to ${n} (was ${before})`, before, after: n });
  revalidatePath("/admin/inventory");
  return "saved";
}

/** The switch for back in stock emails, on the Inventory tab. Off by default. */
export async function backInStockSettingAction(form: FormData) {
  const me = await requireAdmin("inventory");
  const on = form.get("emails") === "on";
  const before = await getSetting("back_in_stock_emails");
  if (before !== on) {
    await setSetting("back_in_stock_emails", on, me.name);
    await logActivity(me, { area: "settings", action: "edited", entity: "Back in stock emails", summary: `Turned back in stock emails ${on ? "on" : "off"}`, before: { emails: before }, after: { emails: on } });
  }
  revalidatePath("/admin/inventory");
}
