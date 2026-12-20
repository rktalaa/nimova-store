import Link from "next/link";
import { BottomNav, CartLink, CountryPicker, MobileMenu, NewsletterForm, OfferStrip, Perks, SearchBox, SearchToggle } from "@/components/header-bits";
import { CookieConsent, CookieSettingsLink } from "@/components/consent";
import { siteOffer } from "@/lib/discounts";
import { money } from "@/lib/money";
import { countryFor, listCountries } from "@/lib/store";
import { publishableKey } from "@/lib/stripe";
import { WishlistLink } from "@/components/wishlist";
import { NAV, defaultFooter, getAnalytics, getTheme, themeCss } from "@/lib/theme";

/** The shop's header, offer strip, footer and phone menu around a page, for one country. */
export async function ShopFrame({ cc, children }: { cc: string; children: React.ReactNode }) {
  const [countries, country, theme, analytics] = await Promise.all([listCountries(), countryFor(cc), getTheme(), getAnalytics()]);
  // Menu, footer, colours and fonts come from the admin's Theme page; anything not set there is the built-in look.
  const nav = theme.nav?.length ? theme.nav : NAV;
  const footer = theme.footer ?? await defaultFooter();
  const css = themeCss(theme);
  const logo = theme.logoUrl ? <img src={theme.logoUrl} alt="nimova" /> : "nimova";
  const offer = country.enabled ? await siteOffer(country.code, country.currency) : null;
  const testMode = publishableKey().startsWith("pk_test"); // only when a test key is actually in use
  const picker = countries.map((c) => ({ code: c.code, currency: c.currency, name: c.name }));
  // Trust line under the header, built only from the shopper's country settings.
  const perks = country.enabled ? [
    country.freeShippingOver != null ? `Free delivery over ${money(country.freeShippingOver, country.currency)}` : "",
    `Delivered in ${country.tatMinDays === country.tatMaxDays ? country.tatMinDays : `${country.tatMinDays} to ${country.tatMaxDays}`} days`,
    country.codEnabled ? "Cash on delivery" : "",
  ].filter(Boolean) : [];
  return (
    <>
          {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
          {testMode && <div className="note">Test store. Payments run in Stripe test mode, so no real money moves.</div>}
          {theme.announcement && <div className="announce"><div className="wrap">
            {theme.announcementHref ? <Link href={theme.announcementHref}>{theme.announcement}</Link> : <span>{theme.announcement}</span>}
          </div></div>}
          {offer && <OfferStrip text={offer.text} code={offer.code} />}
          <header className="site-header">
            <div className="wrap">
              <MobileMenu links={nav} logo={theme.logoUrl}>
                <CountryPicker current={country.code} options={picker} />
              </MobileMenu>
              <Link className={theme.logoUrl ? "logo logo-img" : "logo"} href="/">{logo}</Link>
              <nav className="site-nav" aria-label="Main">
                {nav.map((l) => <Link key={l.href + l.label} href={l.href}>{l.label}</Link>)}
              </nav>
              <SearchBox className="search-top" />
              <div className="tools">
                <SearchToggle />
                <CountryPicker current={country.code} options={picker} />
                <Link className="icon acct" href="/account" aria-label="Account">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
                </Link>
                <WishlistLink />
                <CartLink />
              </div>
            </div>
            <div className="wrap search-row"><SearchBox /></div>
          </header>
          {perks.length > 0 && <Perks items={perks} />}
          <main>{children}</main>
          <footer className="site-footer">
            <div className="wrap">
              <div className="news">
                <div><h2 style={{ margin: 0 }}>Stay in touch</h2><p className="sub">New products, restocks and feeding tips. No spam.</p></div>
                <NewsletterForm />
              </div>
              <div className="foot-cols">
                {footer.map((col, i) => (
                  <div key={i}>{col.title && <h3>{col.title}</h3>}<ul>
                    {col.links.map((l) => <li key={l.href + l.label}>{/^(https|mailto):/.test(l.href) ? <a href={l.href}>{l.label}</a> : <Link href={l.href}>{l.label}</Link>}</li>)}
                  </ul></div>
                ))}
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
                <span><Link href="/policies/privacy-policy">Privacy policy</Link> · <Link href="/policies/terms-of-service">Terms of service</Link>{(analytics.ga4 || analytics.metaPixel) && <> · <CookieSettingsLink /></>}</span>
              </div>
            </div>
          </footer>
          <BottomNav />
          {(analytics.ga4 || analytics.metaPixel) && <CookieConsent ga4={analytics.ga4} metaPixel={analytics.metaPixel} />}
    </>
  );
}
