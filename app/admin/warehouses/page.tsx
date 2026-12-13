import { requireAdmin } from "@/lib/admin-auth";
import { listWarehouses } from "@/lib/admin-stock";
import { allCountries } from "@/lib/admin-content";
import { WarehouseForm } from "./warehouse-form";

export const metadata = { title: "Warehouses" };
export const dynamic = "force-dynamic";

export default async function Warehouses() {
  await requireAdmin("warehouses");
  const [whs, countries] = await Promise.all([listWarehouses(), allCountries()]);
  const serves = (code: string) => countries.filter((c) => c.warehouseCode === code).map((c) => c.name).join(", ");
  return (
    <div className="wrap" style={{ maxWidth: 980 }}>
      <h1>Warehouses</h1>
      <p className="date">Where stock is kept and shipped from. Each country in Serviceability ships from one warehouse, and Inventory counts stock per warehouse. A warehouse that&apos;s turned off drops out of Inventory, but orders already sent there keep it.</p>
      {[...whs, null].map((w) => (
        <WarehouseForm key={w?.code ?? "new"} serves={w ? serves(w.code) : ""} w={w ? {
          code: w.code, name: w.name, country: w.country ?? "", city: w.city ?? "", address: w.address ?? "", contact: w.contact ?? "", active: w.active, setUp: w.setUp,
        } : null} />
      ))}
    </div>
  );
}
