import { minorPerUnit } from "@/lib/money";

/** Splits a price into currency, whole number and decimals, e.g. AED 1,234.50. */
function parts(minor: number, currency: string) {
  const per = minorPerUnit(currency);
  const value = minor / per;
  const digits = per === 1 ? 0 : per === 1000 ? 3 : 2;
  const whole = Math.trunc(value);
  const frac = Number.isInteger(value) ? "" : (value - whole).toFixed(digits).slice(1);
  return { whole: new Intl.NumberFormat("en").format(whole), frac };
}

/**
 * A storefront price: a small currency code, the amount in bold and any decimals smaller,
 * the way noon and Mumzworld show prices. With a higher was-price it adds the old price
 * struck through and the saving. Text such as emails keeps using money().
 */
export function Price({ amount, currency, was, size = "md", className = "" }: { amount: number; currency: string; was?: number | null; size?: "sm" | "md" | "lg"; className?: string }) {
  const p = parts(amount, currency);
  const off = was != null && was > amount ? Math.round((1 - amount / was) * 100) : 0;
  const w = off ? parts(was!, currency) : null;
  return (
    <span className={`pr pr-${size} ${className}`.trim()}>
      <span className="pr-now" aria-label={`${currency} ${p.whole}${p.frac}`}>
        <span className="pr-cur" aria-hidden>{currency}</span>
        <span className="pr-amt" aria-hidden>{p.whole}{p.frac && <small>{p.frac}</small>}</span>
      </span>
      {w && <>
        <s className="pr-was"><span className="sr">Was </span>{currency} {w.whole}{w.frac}</s>
        {off >= 1 && <span className="pr-off">{off}% off</span>}
      </>}
    </span>
  );
}
