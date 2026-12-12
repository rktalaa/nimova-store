const ZERO_DECIMAL = new Set(["JPY", "KRW"]);
const THREE_DECIMAL = new Set(["KWD", "BHD", "OMR", "JOD"]);

export function minorPerUnit(currency: string) {
  if (ZERO_DECIMAL.has(currency)) return 1;
  if (THREE_DECIMAL.has(currency)) return 1000;
  return 100;
}

export function toMinor(amount: number, currency: string) {
  return Math.round(amount * minorPerUnit(currency));
}

/** Formats minor units, e.g. 6900 AED -> "AED 69". */
export function money(minor: number, currency: string) {
  const value = minor / minorPerUnit(currency);
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value).replace(/ /g, " ");
}

/** "Mon 14 Dec to Wed 16 Dec" from today plus the delivery window. */
export function arrivalWindow(minDays: number, maxDays: number, from = new Date()) {
  const fmt = (n: number) => {
    const d = new Date(from);
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Dubai" });
  };
  return `${fmt(minDays)} to ${fmt(maxDays)}`;
}
