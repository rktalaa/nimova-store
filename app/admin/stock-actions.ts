"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { saveWarehouse, setOnHand } from "@/lib/admin-stock";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);

export async function saveWarehouseAction(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin("warehouses");
  try {
    await saveWarehouse({
      code: str(form, "code"), name: str(form, "name"), country: str(form, "country"), city: str(form, "city"),
      address: str(form, "address"), contact: str(form, "contact"), active: form.get("active") === "on",
    });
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
  for (const [k, v] of form.entries()) {
    const m = /^q:(\d+):([A-Z0-9-]{2,20})$/.exec(k);
    if (!m) continue;
    const raw = String(v).trim();
    if (raw === "") continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return `${raw} isn't a stock count. Use whole numbers from 0.`;
    if (await setOnHand(Number(m[1]), m[2], Math.round(n), reason === `Count by ${me.name}` ? reason : `${reason} (by ${me.name})`)) changed++;
  }
  revalidatePath("/admin/inventory");
  return changed ? `saved:${changed}` : "saved:0";
}
