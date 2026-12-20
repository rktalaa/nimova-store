import { eq } from "drizzle-orm";
import { db, t } from "@/db";

/** Store-wide switches. Anything missing from the table uses the default here. */
export const SETTINGS = {
  // Off until Raman says yes: when on, buyers get one email asking for a review a few days after delivery.
  review_request_emails: false as boolean,
  review_request_days: 4 as number,
  review_request_since: "" as string, // when the emails were last switched on; orders delivered before that are left out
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
