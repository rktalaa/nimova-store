"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Cookie choice for the analytics set on the admin's Theme page (Google Analytics 4, Meta pixel).
 * Nothing loads until the shopper presses Accept; "Only necessary" keeps them off. The choice is kept for a year
 * in the nimova_consent cookie ("all" or "necessary"). The footer's "Cookie settings" link asks again.
 */
const COOKIE = "nimova_consent";
const OPEN_EVENT = "nimova:cookie-settings";
type Choice = "all" | "necessary" | null;
type Fbq = { (...a: unknown[]): void; callMethod?: (...a: unknown[]) => void; queue: unknown[]; loaded: boolean; version: string; push: unknown };
type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: Fbq; _fbq?: Fbq };

const readChoice = (): Choice => {
  const m = document.cookie.match(/(?:^|;\s*)nimova_consent=(all|necessary)/);
  return (m?.[1] as Choice) ?? null;
};

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const el = document.createElement("script");
  el.async = true;
  el.src = src;
  document.head.appendChild(el);
}

function loadGa4(id: string) {
  const w = window as W;
  if (w.gtag) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() { w.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  w.gtag("js", new Date());
  w.gtag("config", id); // later page changes are counted by GA4's own "page changes based on browser history" setting
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
}

function loadPixel(id: string) {
  const w = window as W;
  if (w.fbq) return;
  // Meta's standard pixel set-up, written out: calls made before the script arrives wait in a queue.
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue.push(args);
  } as Fbq;
  fbq.queue = []; fbq.loaded = true; fbq.version = "2.0"; fbq.push = fbq;
  w.fbq = fbq; w._fbq = fbq;
  addScript("https://connect.facebook.net/en_US/fbevents.js");
  fbq("init", id);
  fbq("track", "PageView");
}

export function CookieConsent({ ga4, metaPixel }: { ga4: string; metaPixel: string }) {
  const [choice, setChoice] = useState<Choice | "unknown">("unknown");
  const path = usePathname();
  useEffect(() => {
    setChoice(readChoice());
    const reopen = () => setChoice(null);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);
  useEffect(() => {
    if (choice !== "all") return;
    if (ga4) loadGa4(ga4);
    if (metaPixel) loadPixel(metaPixel);
  }, [choice, ga4, metaPixel]);
  // The pixel counts each page change in the shop (the first page is counted when it loads).
  const [first, setFirst] = useState(true);
  useEffect(() => {
    if (first) { setFirst(false); return; }
    const w = window as W;
    if (choice === "all" && w.fbq) w.fbq("track", "PageView");
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (c: "all" | "necessary") => {
    document.cookie = `${COOKIE}=${c}; path=/; max-age=${365 * 86400}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    // Turning analytics off after it was on takes a fresh page, so the scripts already loaded stop.
    if (c === "necessary" && ((window as W).gtag || (window as W).fbq)) { location.reload(); return; }
    setChoice(c);
  };
  if (choice !== null) return null;
  return (
    <div className="consent" role="dialog" aria-label="Cookies" aria-live="polite">
      <p>We use cookies to run the store. With your OK we also use analytics cookies to see how the store is used and improve it. <a href="/policies/privacy-policy">Privacy policy</a></p>
      <div className="consent-acts">
        <button type="button" className="btn alt sm" onClick={() => save("necessary")}>Only necessary</button>
        <button type="button" className="btn sm" onClick={() => save("all")}>Accept</button>
      </div>
    </div>
  );
}

/** "Cookie settings" in the footer: shows the cookie choice again. */
export function CookieSettingsLink() {
  return <button type="button" className="link foot-link" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>Cookie settings</button>;
}
