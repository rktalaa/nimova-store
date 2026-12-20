import type { Metadata } from "next";
import { Barlow, Inter } from "next/font/google";
import "./globals.css";
import "./styles/admin.css";
import "./styles/shop.css";
import "./styles/cart.css";
import { CartProvider } from "@/components/cart";
import { siteUrl } from "@/lib/site";

const head = Barlow({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-head" });
const body = Inter({ subsets: ["latin"], variable: "--font-body" });

const DESCRIPTION = "Thoughtful, practical baby feeding essentials: stainless suction bowls, weaning sets and first spoons, delivered across the UAE and Saudi Arabia.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "nimova | Baby feeding and weaning essentials", template: "%s | nimova" },
  description: DESCRIPTION,
  applicationName: "nimova",
  openGraph: { siteName: "nimova", type: "website", locale: "en_AE", title: "nimova | Baby feeding and weaning essentials", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

/** The page frame shared by the shop and the admin. The shop's header and footer are in app/s/[cc]/layout.tsx. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body>
        <CartProvider>{children}</CartProvider>
        
      </body>
    </html>
  );
}
