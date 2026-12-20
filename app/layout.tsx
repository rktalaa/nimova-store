import type { Metadata } from "next";
import { Barlow, Hanken_Grotesk, Inter, Poppins, Quicksand } from "next/font/google";
import "./globals.css";
import "./styles/admin.css";
import "./styles/shop.css";
import "./styles/cart.css";
import "./styles/content.css";
import { CartProvider } from "@/components/cart";
import { siteUrl } from "@/lib/site";

// The heading and text fonts. Barlow and Inter are the store's own; the others can be picked on the admin's Theme page
// (lib/theme.ts), which switches --font-head and --font-body. Only those two are preloaded, so the rest cost nothing
// until a theme uses them.
const barlow = Barlow({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--f-barlow" });
const inter = Inter({ subsets: ["latin"], variable: "--f-inter" });
const quicksand = Quicksand({ subsets: ["latin"], variable: "--f-quicksand", preload: false });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--f-hanken", preload: false });
const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--f-poppins", preload: false });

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
    <html lang="en" className={[barlow, inter, quicksand, hanken, poppins].map((f) => f.variable).join(" ")}>
      <body>
        <CartProvider>{children}</CartProvider>
        
      </body>
    </html>
  );
}
