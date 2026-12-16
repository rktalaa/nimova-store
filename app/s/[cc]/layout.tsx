import { ShopFrame } from "@/components/shop-frame";

// Shop pages are made once per country and kept in Vercel's cache, so shoppers get them at once.
// Any admin change clears the cache (see lib/refresh-store.ts); every 5 minutes is a safety net.
export const revalidate = 300;
export function generateStaticParams() { return []; }

export default async function ShopLayout({ children, params }: { children: React.ReactNode; params: Promise<{ cc: string }> }) {
  const { cc } = await params;
  return <ShopFrame cc={cc}>{children}</ShopFrame>;
}
