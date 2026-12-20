import { requireAdmin } from "@/lib/admin-auth";
import { allCountries } from "@/lib/admin-content";
import { listWarehouses } from "@/lib/admin-stock";
import { allRoutes } from "@/lib/routes";
import { minorPerUnit } from "@/lib/money";
import { CountryForm } from "./country-form";
import { CutoffForm } from "./cutoff-form";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Serviceability" };
export const dynamic = "force-dynamic";

export default async function Settings() {
  await requireAdmin("serviceability");
  const [countries, whs, routes, cutoff] = await Promise.all([allCountries(), listWarehouses(), allRoutes(), getSetting("dispatch_cutoff")]);
  const warehouses = whs.map((w) => ({ code: w.code, name: w.name, active: w.active }));
  const major = (v: number | null, c: string) => (v == null ? "" : String(v / minorPerUnit(c)));
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Serviceability</h1>
      <p className="date">Where the store sells (serviceability), which warehouses ship there and in how many days, fees and cash on delivery. Fees are in each country&apos;s currency. Changes show on the store straight away.</p>
      <CutoffForm cutoff={cutoff} />
      {[...countries, null].map((c) => (
        <CountryForm key={c?.code ?? "new"} warehouses={warehouses} c={c ? {
          code: c.code, name: c.name, currency: c.currency, enabled: c.enabled, routes: (() => {
            const mine = routes.filter((r) => r.country === c.code).map((r) => ({ warehouseCode: r.warehouseCode, tatMinDays: String(r.tatMinDays), tatMaxDays: String(r.tatMaxDays) }));
            return mine.length || !c.warehouseCode ? mine : [{ warehouseCode: c.warehouseCode, tatMinDays: String(c.tatMinDays), tatMaxDays: String(c.tatMaxDays) }];
          })(),
          shippingFee: major(c.shippingFee, c.currency), freeShippingOver: major(c.freeShippingOver, c.currency), codEnabled: c.codEnabled, codUntilCards: c.codUntilCards, codFee: major(c.codFee, c.currency), sortOrder: String(c.sortOrder),
        } : null} />
      ))}
    </div>
  );
}
