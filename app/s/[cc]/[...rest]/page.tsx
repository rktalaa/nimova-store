import { missing } from "@/lib/redirects";

/** Any address the shop doesn't have, shown inside the shop's header and footer, unless the admin's redirect list
 * sends it somewhere else (old Shopify addresses and renamed pages). */
export default async function Missing({ params }: { params: Promise<{ rest: string[] }> }) {
  const { rest } = await params;
  return missing(`/${rest.join("/")}`);
}
