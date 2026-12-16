import { revalidatePath } from "next/cache";

/** Clears the cached shop pages, so the next shopper sees a change made in the admin straight away.
 * Safe to call anywhere: outside a request (build scripts) it does nothing. */
export function refreshStore() {
  try { revalidatePath("/", "layout"); } catch { /* not in a request */ }
}
