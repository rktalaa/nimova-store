import { minorPerUnit } from "./money";

/** A base price turned into another currency and rounded to .99 or .00 (whole units where a currency has no cents). */
export function convert(amount: number, rate: number, currency: string, round: "99" | "00") {
  const v = amount * rate;
  if (minorPerUnit(currency) === 1) return String(Math.max(1, Math.round(v)));
  const whole = Math.max(1, Math.round(v));
  return round === "99" ? (whole - 0.01).toFixed(2) : whole.toFixed(2);
}
