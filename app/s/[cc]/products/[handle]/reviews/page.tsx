import type { Metadata } from "next";
import { ProductDetail, productMetadata } from "../view";

/** Same product page with the reviews sorted or filtered. Reached only through the shop's rewrite, never cached. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ cc: string; handle: string }>; searchParams: Promise<{ sort?: string; stars?: string; photos?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cc, handle } = await params;
  return { ...(await productMetadata(cc, handle)), robots: { index: false, follow: true } };
}

export default async function FilteredReviews({ params, searchParams }: Props) {
  const [{ cc, handle }, sp] = await Promise.all([params, searchParams]);
  return <ProductDetail cc={cc} handle={handle} f={{ sort: sp.sort, stars: Number(sp.stars) || undefined, photos: sp.photos === "1" || undefined }} />;
}
