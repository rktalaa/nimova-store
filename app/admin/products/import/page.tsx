import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { catalogSetup } from "@/lib/admin-catalog";
import { uploadsReady } from "@/lib/upload";
import { ImportForm } from "./import-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Upload products" };

export default async function ImportPage() {
  await requireAdmin("products");
  const { currencies } = await catalogSetup();
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <p style={{ marginTop: 20 }}><Link href="/admin/products">← Products</Link></p>
      <h1>Upload products</h1>
      <div className="panel">
        <p style={{ marginTop: 0 }}>Upload either file. Products are matched by web address: new ones are added, existing ones are updated, and products not in the file stay as they are.</p>
        <ul>
          <li><b>Shopify product export:</b> in Shopify, Products, Export, &ldquo;All products&rdquo;, CSV for Excel or plain CSV.</li>
          <li><b>This store&apos;s sheet:</b> <a href="/admin/products/template">download the template</a>, or <a href="/admin/products/export">download the current catalog</a>, edit it and upload it back. Lists like bullet points, tags and images are separated by |.</li>
        </ul>
      </div>
      <ImportForm currencies={currencies} uploads={uploadsReady()} />
    </div>
  );
}
