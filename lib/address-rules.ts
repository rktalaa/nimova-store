/** Address fields that change by country: what the state and postcode boxes are called, whether they're needed, and a phone example. Used by the checkout form and checked again on the server. */
export type AddressRule = {
  region: { label: string; required: boolean };
  postcode: { label: string; required: boolean; pattern?: string; hint?: string };
  phoneExample: string;
};

const DEFAULT: AddressRule = {
  region: { label: "Area or state", required: false },
  postcode: { label: "Postcode", required: false },
  phoneExample: "+971 50 123 4567",
};

const RULES: Record<string, AddressRule> = {
  AE: DEFAULT,
  SA: { region: { label: "Region", required: false }, postcode: { label: "Postal code", required: false, pattern: "\\d{5}", hint: "5 digits" }, phoneExample: "+966 50 123 4567" },
  IN: { region: { label: "State", required: true }, postcode: { label: "PIN code", required: true, pattern: "\\d{6}", hint: "6 digits" }, phoneExample: "+91 98765 43210" },
  US: { region: { label: "State", required: true }, postcode: { label: "ZIP code", required: true, pattern: "\\d{5}(-\\d{4})?", hint: "5 digits" }, phoneExample: "+1 212 555 0123" },
};

export const addressRule = (country: string): AddressRule => RULES[country] ?? DEFAULT;

/** Returns a message for the shopper, or null when the address is fine for that country. */
export function addressProblem(country: string, a: { region?: string; postcode?: string }): string | null {
  const r = addressRule(country);
  const region = a.region?.trim() ?? "", postcode = a.postcode?.trim() ?? "";
  if (r.region.required && !region) return `Add your ${r.region.label.toLowerCase()}.`;
  if (r.postcode.required && !postcode) return `Add your ${r.postcode.label}.`;
  if (postcode && r.postcode.pattern && !new RegExp(`^(?:${r.postcode.pattern})$`).test(postcode)) return `Check your ${r.postcode.label}: it should be ${r.postcode.hint}.`;
  return null;
}

/**
 * Mobile numbers by country, as couriers need them. Only used to flag an order for a closer look in the admin;
 * checkout doesn't refuse a number that fails, so no real order is turned away by a rule that is too strict.
 */
const PHONES: Record<string, { cc: string; local: RegExp; hint: string }> = {
  AE: { cc: "971", local: /^5\d{8}$/, hint: "a UAE mobile, 05X XXX XXXX" },
  SA: { cc: "966", local: /^5\d{8}$/, hint: "a Saudi mobile, 05X XXX XXXX" },
  IN: { cc: "91", local: /^[6-9]\d{9}$/, hint: "a 10-digit Indian mobile" },
  US: { cc: "1", local: /^[2-9]\d{9}$/, hint: "a 10-digit US number" },
};

/** A note for the team when a phone number doesn't look like the country's, else null. */
export function phoneProblem(country: string, phone: string | null | undefined): string | null {
  const rule = PHONES[country];
  if (!rule) return null;
  let d = (phone ?? "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) { if (!d.startsWith(`+${rule.cc}`)) return `Phone ${phone} isn't ${rule.hint}.`; d = d.slice(1 + rule.cc.length); }
  else if (d.startsWith(`00${rule.cc}`)) d = d.slice(2 + rule.cc.length);
  else if (d.length > 10 && d.startsWith(rule.cc)) d = d.slice(rule.cc.length);
  d = d.replace(/^0/, "");
  return rule.local.test(d) ? null : `Phone ${phone} isn't ${rule.hint}.`;
}
