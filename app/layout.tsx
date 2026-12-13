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
              <div className="news">
                <div><h2 style={{ margin: 0 }}>Stay in touch</h2><p className="sub">New products, restocks and feeding tips. No spam.</p></div>
                <NewsletterForm />
              </div>
              <div className="foot-cols">
                <div><h3>Shop</h3><ul>
                  <li><Link href="/collections/all">All products</Link></li>
                  <li><Link href="/products/mealtime-starter-set">Weaning set</Link></li>
                  <li><Link href="/products/3-in-1-baby-bowl">Suction bowls</Link></li>
                  <li><Link href="/products/firsthold-spoon-fork">Spoon &amp; fork</Link></li>
                </ul></div>
                <div><h3>Nimova</h3><ul>
                  <li><Link href="/pages/about-us">About us</Link></li>
                  <li><Link href="/pages/how-we-develop-our-products">How we make our products</Link></li>
                  <li><Link href="/blogs/news">Journal</Link></li>
                  <li><Link href="/account">My account</Link></li>
                </ul></div>
                <div><h3>Help</h3><ul>
                  <li><Link href="/pages/contact">Contact us</Link></li>
                  <li><Link href="/pages/faq">FAQs</Link></li>
                  <li><Link href="/policies/shipping-policy">Shipping</Link></li>
                  <li><Link href="/policies/refund-policy">Returns and refunds</Link></li>
                  <li><a href="mailto:care@nimovababy.com">care@nimovababy.com</a></li>
                </ul></div>
                <div><h3>Follow us</h3>
                  <div className="socials">
                    <a href="https://www.instagram.com/nimovababyessentials" aria-label="Instagram" rel="noopener" target="_blank"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg></a>
                    <a href="https://www.facebook.com/nimovababyessentials" aria-label="Facebook" rel="noopener" target="_blank"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v6h4v-6h3l.5-4h-3.5V8.8c0-.5.3-.8.5-.8z" /></svg></a>
                    <a href="https://www.youtube.com/@nimovababyessentials" aria-label="YouTube" rel="noopener" target="_blank"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1c.3-1.2.4-2.5.4-3.8s-.1-2.6-.4-3.8zM10 15V9l5.2 3L10 15z" /></svg></a>
                  </div>
                </div>
              </div>
              <div className="foot">
                <span>© {new Date().getFullYear()} Nimova. All rights reserved.</span>
                <span><Link href="/policies/privacy-policy">Privacy policy</Link> · <Link href="/policies/terms-of-service">Terms of service</Link></span>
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
