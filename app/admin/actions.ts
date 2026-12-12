"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@/db/schema";
import { ADMIN_COOKIE, adminCookieOptions, adminCookieValue, checkPassword, requireAdmin } from "@/lib/admin-auth";
import { AdminError, addNote, markCashCollected, moveOrder } from "@/lib/admin-orders";
import { sendConfirmation } from "@/lib/orders";
import { orderByNumber } from "@/lib/admin-orders";

export async function login(_: string | null, form: FormData) {
  const pw = String(form.get("password") ?? "");
  if (!checkPassword(pw)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return "That password isn't right.";
  }
  (await cookies()).set(ADMIN_COOKIE, adminCookieValue(), adminCookieOptions);
  redirect("/admin/orders");
}

export async function logout() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin/login");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);

/** Every order action: checks the admin, does it, and returns an error message or null. */
export async function orderAction(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const number = str(form, "number");
  const action = str(form, "action");
  try {
    if (action === "move") {
      await moveOrder(number, str(form, "to") as OrderStatus, {
        carrier: str(form, "carrier"), trackingNumber: str(form, "trackingNumber"), trackingUrl: str(form, "trackingUrl"), note: str(form, "note"),
      });
    } else if (action === "cash") await markCashCollected(number);
    else if (action === "note") await addNote(number, str(form, "note"));
    else if (action === "resend") {
      const o = await orderByNumber(number);
      if (o) await sendConfirmation(o.id);
    } else return "Unknown action.";
  } catch (e) {
    if (e instanceof AdminError) return e.message;
    throw e;
  }
  revalidatePath(`/admin/orders/${number}`);
  return null;
}
