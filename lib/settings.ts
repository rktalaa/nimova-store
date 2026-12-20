import { eq } from "drizzle-orm";
import { db, t } from "@/db";

/** Store-wide switches. Anything missing from the table uses the default here. */
export const SETTINGS = {
  // Off until Raman says yes: when on, buyers get one email asking for a review a few days after delivery.
  review_request_emails: false as boolean,
  review_request_days: 4 as number,
  review_request_since: "" as string, // when the emails were last switched on; orders delivered before that are left out
  low_stock_default: 5 as number, // free stock at or below this is marked low, unless a product sets its own
  fx_rates: {} as Record<string, number>, // rate helper: 1 AED in each currency, e.g. { SAR: 1.02 }; empty = worked out from current prices
  fx_round: "99" as "99" | "00", // rate helper rounding: 49.99 or 50.00
  email_reply_to: "" as string, // where replies to store emails go; empty = the from address
  // Off until the team switches it on: when on, shoppers waiting for a sold-out product get one email once it is back.
  back_in_stock_emails: false as boolean,
  // Orders placed before this time (Gulf time, 24-hour HH:MM) leave the same day; later ones count from the next day.
  dispatch_cutoff: "14:00" as string,
  // Off until switched on under Emails: a welcome email to new newsletter sign-ups.
  newsletter_welcome_emails: false as boolean,
  // Off until switched on under Emails: one reminder to shoppers who typed their email at checkout but didn't order.
  abandoned_checkout_emails: false as boolean,
  abandoned_checkout_since: "" as string, // when they were last switched on; checkouts started before that are left out
};
export type SettingKey = keyof typeof SETTINGS;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof SETTINGS)[K]> {
  try {
    const [row] = await db().select().from(t.storeSettings).where(eq(t.storeSettings.key, key));
    if (row && typeof row.value === typeof SETTINGS[key]) return row.value as (typeof SETTINGS)[K];
  } catch (e) {
    console.error("setting read failed, using default", key, e);
  }
  return SETTINGS[key];
}

export async function setSetting<K extends SettingKey>(key: K, value: (typeof SETTINGS)[K], by: string) {
  await db().insert(t.storeSettings).values({ key, value, updatedBy: by, updatedAt: new Date() })
    .onConflictDoUpdate({ target: t.storeSettings.key, set: { value, updatedBy: by, updatedAt: new Date() } });
}

export async function settingRow(key: SettingKey) {
  const [row] = await db().select().from(t.storeSettings).where(eq(t.storeSettings.key, key));
  return row ?? null;
}
