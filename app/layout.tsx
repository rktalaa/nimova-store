import type { Metadata } from "next";
import Link from "next/link";
import { Barlow, Inter } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/cart";
import { CartLink, CountryPicker, NewsletterForm } from "@/components/header-bits";
import { Chrome } from "@/components/chrome";
import { currentCountry, listCountries } from "@/lib/store";
import { publishableKey } from "@/lib/stripe";

const head = Barlow({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-head" });
const body = Inter({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: "nimova", template: "%s | nimova" },
  description: "Thoughtful, practical baby feeding essentials.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [countries, country] = await Promise.all([listCountries(), currentCountry()]);
  const testMode = publishableKey().startsWith("pk_test"); // only when a test key is actually in use
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body>
        <CartProvider>
          <Chrome
            top={<>
          {testMode && <div className="note">Test store. Payments run in Stripe test mode, so no real money moves.</div>}
          <header className="site-header">
            <div className="wrap">
              <Link className="logo" href="/">nimova</Link>
              <nav className="site-nav" aria-label="Main">
                <Link href="/">Home</Link>
                <Link href="/collections/all">Shop</Link>
                <Link href="/blogs/news">Blogs</Link>
                <Link href="/pages/contact">Contact</Link>
                <Link href="/pages/about-us">About Us</Link>
              </nav>
              <div className="tools">
                <CountryPicker current={country.code} options={countries.map((c) => ({ code: c.code, currency: c.currency, name: c.name }))} />
                <Link className="icon" href="/account" aria-label="Account">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
                </Link>
                <CartLink />
              </div>
            </div>
          </header>
            </>}
            bottom={
          <footer className="site-footer">
            <div className="wrap">
              <div className="news"><h2 style={{ margin: 0 }}>Stay in touch</h2><NewsletterForm /></div>
              <div className="foot">
                <span><Link href="/pages/about-us">About Us</Link> · <Link href="/pages/contact">Contact</Link></span>
                <span>© {new Date().getFullYear()} Nimova</span>
              </div>
            </div>
          </footer>
            }
          >{children}</Chrome>
        </CartProvider>
      </body>
    </html>
  );
}
