"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@/db/schema";
import { ADMIN_COOKIE, adminCookieOptions, requireAdmin, signIn } from "@/lib/admin-auth";
import { ACTION_LABEL, AdminError, STATUS_LABEL, addNote, markCashCollected, moveOrder, setOrderWarehouse, updateTracking } from "@/lib/admin-orders";
import { sendConfirmation } from "@/lib/orders";
import { orderByNumber } from "@/lib/admin-orders";
import { logActivity } from "@/lib/activity";

export async function login(_: string | null, form: FormData) {
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  const pw = String(form.get("password") ?? "").slice(0, 200);
  const value = pw ? await signIn(email, pw) : null;
  if (!value) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return "That email and password don't match.";
  }
  (await cookies()).set(ADMIN_COOKIE, value, adminCookieOptions);
  redirect("/admin/login");
}

export async function logout() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin/login");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);

/** Every order action: checks the admin, does it, and returns an error message or null. */
export async function orderAction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireAdmin("orders");
  const number = str(form, "number");
  const action = str(form, "action");
  try {
    if (action === "move") {
      await moveOrder(number, str(form, "to") as OrderStatus, {
        carrier: str(form, "carrier"), trackingNumber: str(form, "trackingNumber"), trackingUrl: str(form, "trackingUrl"), note: str(form, "note"),
        restock: form.get("restock") === "on",
      }, me.name);
    } else if (action === "cash") await markCashCollected(number, me.name);
    else if (action === "warehouse") await setOrderWarehouse(number, str(form, "warehouseCode"), me.name);
    else if (action === "note") await addNote(number, String(form.get("note") ?? "").slice(0, 1000), form.get("kind") === "customer" ? "customer" : "internal", me);
    else if (action === "tracking") {
      const r = await updateTracking(number, { carrier: str(form, "carrier"), trackingNumber: str(form, "trackingNumber"), trackingUrl: str(form, "trackingUrl") }, me.name);
      await logActivity(me, { area: "orders", action: "edited", entity: `Order ${number}`, summary: `Changed the courier details on order ${number}`, before: r.before, after: r.after });
      revalidatePath(`/admin/orders/${number}`);
      return null;
    }
    else if (action === "resend") {
      const o = await orderByNumber(number);
      if (o) await sendConfirmation(o.id);
    } else return "Unknown action.";
  } catch (e) {
    if (e instanceof AdminError) return e.message;
    throw e;
  }
  const what: Record<string, string> = { move: `Moved order ${number} to ${str(form, "to")}`, cash: `Marked cash collected on order ${number}`,
    warehouse: `Set order ${number} to ship from ${str(form, "warehouseCode")}`, note: `Added ${form.get("kind") === "customer" ? "a note for the customer" : "an internal note"} to order ${number}`, resend: `Resent the confirmation for order ${number}` };
  await logActivity(me, { area: "orders", action: action === "move" ? "moved" : action, entity: `Order ${number}`, summary: what[action] ?? `${action} on order ${number}`,
    after: action === "note" ? { note: str(form, "note"), kind: form.get("kind") === "customer" ? "customer" : "internal" } : action === "move" ? { status: str(form, "to"), carrier: str(form, "carrier") || undefined, trackingNumber: str(form, "trackingNumber") || undefined } : undefined });
  revalidatePath(`/admin/orders/${number}`);
  return null;
}

/** Orders the bulk buttons can move, and the stage each one moves them to. */
const BULK: Record<string, OrderStatus> = { confirm: "confirmed", pack: "packed" };
export type BulkResult = { ok: string[]; failed: string[]; msg: string } | null;

/** Confirms or packs several orders at once, one by one through the same rules (and emails) as the order page. */
export async function bulkOrderAction(_: BulkResult, form: FormData): Promise<BulkResult> {
  const me = await requireAdmin("orders");
  const to = BULK[str(form, "bulk")];
  const numbers = [...new Set(form.getAll("n").map((v) => String(v).trim()).filter((v) => /^[A-Z0-9-]{3,40}$/.test(v)))].slice(0, 100);
  if (!to) return { ok: [], failed: [], msg: "Pick what to do." };
  if (!numbers.length) return { ok: [], failed: [], msg: "Tick the orders first." };
  const ok: string[] = [], failed: string[] = [];
  for (const n of numbers) {
    try {
      await moveOrder(n, to, {}, me.name);
      ok.push(n);
    } catch (e) {
      if (!(e instanceof AdminError)) throw e;
      failed.push(`${n}: ${e.message}`);
    }
  }
  if (ok.length) await logActivity(me, { area: "orders", action: "moved", entity: ok.length === 1 ? `Order ${ok[0]}` : `${ok.length} orders`,
    summary: `${ACTION_LABEL[to]}: ${ok.slice(0, 10).join(", ")}${ok.length > 10 ? ` and ${ok.length - 10} more` : ""}`, after: { status: to, orders: ok } });
  revalidatePath("/admin/orders");
  return { ok, failed, msg: `${ok.length} order${ok.length === 1 ? "" : "s"} marked ${STATUS_LABEL[to].toLowerCase()}.${failed.length ? ` ${failed.length} couldn't be moved.` : ""}` };
}

/** Marks cash collected on several delivered cash orders at once (the COD reconciliation page). */
export async function bulkCashAction(_: BulkResult, form: FormData): Promise<BulkResult> {
  const me = await requireAdmin("orders");
  const numbers = [...new Set(form.getAll("n").map((v) => String(v).trim()).filter((v) => /^[A-Z0-9-]{3,40}$/.test(v)))].slice(0, 300);
  if (!numbers.length) return { ok: [], failed: [], msg: "Tick the orders first." };
  const ok: string[] = [], failed: string[] = [];
  for (const n of numbers) {
    try { await markCashCollected(n, me.name); ok.push(n); } catch (e) {
      if (!(e instanceof AdminError)) throw e;
      failed.push(`${n}: ${e.message}`);
    }
  }
  if (ok.length) await logActivity(me, { area: "orders", action: "cash", entity: ok.length === 1 ? `Order ${ok[0]}` : `${ok.length} orders`,
    summary: `Marked cash collected on ${ok.slice(0, 10).join(", ")}${ok.length > 10 ? ` and ${ok.length - 10} more` : ""}`, after: { orders: ok } });
  revalidatePath("/admin/orders/cod");
  return { ok, failed, msg: `Cash collected on ${ok.length} order${ok.length === 1 ? "" : "s"}.${failed.length ? ` ${failed.length} skipped.` : ""}` };
}
