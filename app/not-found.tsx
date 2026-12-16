import Link from "next/link";
import { ShopFrame } from "@/components/shop-frame";

export default function NotFound() {
  return <ShopFrame cc="AE"><div className="wrap empty"><h1>Page not found</h1><Link className="btn" href="/">Go home</Link></div></ShopFrame>;
}
