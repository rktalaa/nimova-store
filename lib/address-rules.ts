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
