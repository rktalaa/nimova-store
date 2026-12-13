import { requireAdmin } from "@/lib/admin-auth";
import { ImportContent } from "./import-content";

export const metadata = { title: "Import from Shopify" };

export default async function ImportPage() {
  await requireAdmin("cms");
  return (
    <div className="wrap">
      <h1>Import journal and pages from Shopify</h1>
      <p className="date">This brings over the journal posts, pages (FAQs, About us, Contact) and store policies that were copied from the old Shopify admin. Anything with the same name here is replaced.</p>
      <ImportContent />
    </div>
  );
}
