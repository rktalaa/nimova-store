"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@/db/schema";
import { ADMIN_COOKIE, adminCookieOptions, requireAdmin, signIn } from "@/lib/admin-auth";
import { AdminError, addNote, markCashCollected, moveOrder, setOrderWarehouse } from "@/lib/admin-orders";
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
      }, me.name);
    } else if (action === "cash") await markCashCollected(number, me.name);
    else if (action === "warehouse") await setOrderWarehouse(number, str(form, "warehouseCode"), me.name);
    else if (action === "note") await addNote(number, str(form, "note"), me.name);
    else if (action === "resend") {
      const o = await orderByNumber(number);
      if (o) await sendConfirmation(o.id);
    } else return "Unknown action.";
  } catch (e) {
    if (e instanceof AdminError) return e.message;
    throw e;
  }
  const what: Record<string, string> = { move: `Moved order ${number} to ${str(form, "to")}`, cash: `Marked cash collected on order ${number}`,
    warehouse: `Set order ${number} to ship from ${str(form, "warehouseCode")}`, note: `Added a note to order ${number}`, resend: `Resent the confirmation for order ${number}` };
  await logActivity(me, { area: "orders", action: action === "move" ? "moved" : action, entity: `Order ${number}`, summary: what[action] ?? `${action} on order ${number}`,
    after: action === "note" ? { note: str(form, "note") } : action === "move" ? { status: str(form, "to"), carrier: str(form, "carrier") || undefined, trackingNumber: str(form, "trackingNumber") || undefined } : undefined });
  revalidatePath(`/admin/orders/${number}`);
  return null;
}
