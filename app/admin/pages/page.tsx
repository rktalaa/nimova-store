import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";

// Pages opens on its first tab, Blogs.
export default async function Pages() {
  await requireAdmin("cms");
  redirect("/admin/journal");
}
