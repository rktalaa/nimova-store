import { requireAdmin } from "@/lib/admin-auth";
import { allCountries } from "@/lib/admin-content";
import { minorPerUnit } from "@/lib/money";
import { CountryForm } from "./country-form";

export const metadata = { title: "Countries and delivery" };
export const dynamic = "force-dynamic";

export default async function Settings() {
  await requireAdmin("catalog");
  const countries = await allCountries();
  const major = (v: number | null, c: string) => (v == null ? "" : String(v / minorPerUnit(c)));
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Countries and delivery</h1>
      <p className="date">Where the store sells, which warehouse ships there, delivery days, fees and cash on delivery. Fees are in each country&apos;s currency. Changes show on the store straight away.</p>
      {[...countries, null].map((c) => (
        <CountryForm key={c?.code ?? "new"} c={c ? {
          code: c.code, name: c.name, currency: c.currency, enabled: c.enabled, warehouseCode: c.warehouseCode ?? "", tatMinDays: String(c.tatMinDays), tatMaxDays: String(c.tatMaxDays),
          shippingFee: major(c.shippingFee, c.currency), freeShippingOver: major(c.freeShippingOver, c.currency), codEnabled: c.codEnabled, codFee: major(c.codFee, c.currency), sortOrder: String(c.sortOrder),
        } : null} />
      ))}
    </div>
  );
}
