import type { Metadata } from "next";
import { Blocks } from "@/components/blocks";
import { countryFor, pageBlocks } from "@/lib/store";

export const revalidate = 300;
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home({ params }: { params: Promise<{ cc: string }> }) {
  const country = await countryFor((await params).cc);
  const blocks = await pageBlocks("home", country.code);
  return <Blocks blocks={blocks} country={country} />;
}
