import { requireAdmin } from "@/lib/admin-auth";
import { listWarehouses } from "@/lib/admin-stock";
import { allCountries } from "@/lib/admin-content";
import { allRoutes } from "@/lib/routes";
import { WarehouseForm } from "./warehouse-form";

export const metadata = { title: "Warehouses" };
export const dynamic = "force-dynamic";

export default async function Warehouses() {
  await requireAdmin("warehouses");
  const [whs, countries, routes] = await Promise.all([listWarehouses(), allCountries(), allRoutes()]);
  const serves = (code: string) => countries
    .map((c) => {
      const r = routes.find((x) => x.country === c.code && x.warehouseCode === code);
      const d = r ?? (c.warehouseCode === code && !routes.some((x) => x.country === c.code) ? c : null);
      return d ? `${c.name} (${d.tatMinDays}–${d.tatMaxDays} days)${c.enabled ? "" : ", not selling"}` : null;
    })
    .filter(Boolean).join(", ");
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Warehouses</h1>
      <p className="date">Where stock is kept and shipped from. Serviceability sets which warehouses ship to each country and in how many days, and Inventory counts stock per warehouse. A warehouse that&apos;s turned off drops out of Inventory, but orders already sent there keep it.</p>
      {[...whs, null].map((w) => (
        <WarehouseForm key={w?.code ?? "new"} serves={w ? serves(w.code) : ""} w={w ? {
          code: w.code, name: w.name, country: w.country ?? "", city: w.city ?? "", address: w.address ?? "", contact: w.contact ?? "", cutoffTime: w.cutoffTime ?? "", workingDays: w.workingDays ?? [], active: w.active, setUp: w.setUp,
        } : null} />
      ))}
    </div>
  );
}
