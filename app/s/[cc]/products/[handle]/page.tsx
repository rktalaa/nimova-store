import type { Metadata } from "next";
import { ProductDetail, productMetadata } from "./view";

export const revalidate = 300;
export function generateStaticParams() { return []; }

type Props = { params: Promise<{ cc: string; handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cc, handle } = await params;
  return productMetadata(cc, handle);
}

export default async function ProductPage({ params }: Props) {
  const { cc, handle } = await params;
  return <ProductDetail cc={cc} handle={handle} f={{}} />;
}
