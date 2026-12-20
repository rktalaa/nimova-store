"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useState } from "react";

/** The address the shopper sees. Cached pages are built at /s/{country}/..., so that part is dropped. */
const useShopPath = () => (usePathname() ?? "/").replace(/^\/s\/[A-Z]{2}(?=\/|$)/, "") || "/";
import { useCart } from "./cart";

const flag = (code: string) => code.toUpperCase().replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));

const CartIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5 8h14l-1 13H6z" /><path d="M9 8a3 3 0 0 1 6 0" /></svg>;

export function CartLink() {
  const { count } = useCart();
  return (
    <Link className="icon" href="/cart" aria-label={`Cart, ${count} items`}>
      <CartIcon />
      {count > 0 && <span className="count">{count}</span>}
    </Link>
  );
}

/** Flag and currency in a pill; the native list underneath works well on phones. */
export function CountryPicker({ current, options }: { current: string; options: { code: string; currency: string; name: string }[] }) {
  const router = useRouter();
  const [code, setCode] = useState(current);
  useEffect(() => setCode(current), [current]);
  const now = options.find((o) => o.code === code) ?? options[0];
  return (
    <label className="cpick">
      <span aria-hidden><span className="flag">{flag(now?.code ?? "AE")}</span>{now?.currency}</span>
      <select aria-label="Country and currency" value={code} onChange={async (e) => {
        setCode(e.target.value);
        await fetch("/api/country", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ country: e.target.value }) });
        router.refresh();
      }}>
        {options.map((o) => <option key={o.code} value={o.code}>{flag(o.code)} {o.name} · {o.currency}</option>)}
      </select>
    </label>
  );
}

function SearchInner({ className }: { className?: string }) {
  const q = useSearchParams()?.get("q") ?? "";
  const onSearch = useShopPath() === "/search";
  const router = useRouter();
  const [text, setText] = useState("");
  const [items, setItems] = useState<{ handle: string; title: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const id = useId();
  // Suggestions as you type: product titles only, asked for once typing pauses.
  useEffect(() => {
    const term = text.trim();
    if (term.length < 2) { setItems([]); return; }
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal }).then((r) => r.json())
        .then((d: { items?: { handle: string; title: string }[] }) => { setItems(d.items ?? []); setHi(-1); }).catch(() => {});
    }, 200);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [text]);
  const show = open && items.length > 0 && text.trim().length >= 2;
  return (
    <form className={`search ${className ?? ""}`} action="/search" role="search" onSubmit={(e) => {
      if (show && hi >= 0 && items[hi]) { e.preventDefault(); setOpen(false); router.push(`/products/${items[hi].handle}`); }
    }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" name="q" defaultValue={onSearch ? q : ""} key={onSearch ? q : "x"} placeholder="Search bowls, spoons, cups…" aria-label="Search the store" enterKeyHint="search" autoComplete="off"
        role="combobox" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={show && hi >= 0 ? `${id}-${hi}` : undefined}
        onChange={(e) => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % items.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h <= 0 ? items.length - 1 : h - 1)); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {show && (
        <ul className="suggest" id={`${id}-list`} role="listbox" aria-label="Suggestions">
          {items.map((it, i) => (
            <li key={it.handle} id={`${id}-${i}`} role="option" aria-selected={i === hi}>
              <Link href={`/products/${it.handle}`} className={i === hi ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(false)}>{it.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function SearchBox({ className }: { className?: string }) {
  return <Suspense fallback={<form className={`search ${className ?? ""}`} action="/search" role="search"><input type="search" name="q" placeholder="Search bowls, spoons, cups…" aria-label="Search the store" /></form>}><SearchInner className={className} /></Suspense>;
}

/** The menu button and slide-in menu on phones. */
export function MobileMenu({ links, logo, children }: { links: { href: string; label: string }[]; logo?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = useShopPath();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);
  return (
    <>
      <button type="button" className="icon burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <div className={open ? "drawer open" : "drawer"} aria-hidden={!open}>
        <div className="drawer-bg" onClick={() => setOpen(false)} />
        <nav className="drawer-panel" aria-label="Menu">
          <div className="drawer-top"><span className={logo ? "logo logo-img" : "logo"}>{logo ? <img src={logo} alt="nimova" /> : "nimova"}</span>
            <button type="button" className="icon" aria-label="Close menu" onClick={() => setOpen(false)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          {links.map((l) => <Link key={l.href + l.label} href={l.href} className={path === l.href ? "on" : ""} tabIndex={open ? 0 : -1}>{l.label}</Link>)}
          <Link href="/wishlist" className={path === "/wishlist" ? "on" : ""} tabIndex={open ? 0 : -1}>Wishlist</Link>
          <Link href="/account" tabIndex={open ? 0 : -1}>My account</Link>
          {children && <div className="drawer-foot">{children}</div>}
        </nav>
      </div>
    </>
  );
}

/** App-style tab bar on phones, left off the pages that have their own bottom bar. */
export function BottomNav() {
  const path = useShopPath();
  const { count } = useCart();
  if (path.startsWith("/products/") || path.startsWith("/checkout") || path.startsWith("/cart")) return null;
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) ? "on" : "";
  return (
    <nav className="tabbar" aria-label="Quick links">
      <Link href="/" className={on("/")}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /></svg>Home</Link>
      <Link href="/collections/all" className={on("/collections")}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>Shop</Link>
      <Link href="/search" className={on("/search")}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>Search</Link>
      <Link href="/cart" className={on("/cart")}><span className="tb-ic"><CartIcon />{count > 0 && <span className="count">{count}</span>}</span>Cart</Link>
      <Link href="/account" className={on("/account")}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>Account</Link>
    </nav>
  );
}

export function NewsletterForm() {
  const [done, setDone] = useState(false);
  if (done) return <p style={{ margin: 0 }}>Thanks, you're on the list.</p>;
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      const email = new FormData(e.currentTarget).get("email");
      const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      if (res.ok) setDone(true);
    }}>
      <input type="email" name="email" required placeholder="Email address" aria-label="Email address" />
      <button className="btn mint" type="submit">Sign up</button>
    </form>
  );
}

/** The thin offer line above the header, e.g. "New here? Get 20% off your first order · NIMOVA". Tapping the code copies it. */
export function OfferStrip({ text, code }: { text: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="offer-strip">
      <div className="wrap">
        {/* On phones the line stays on one row: "with code" drops and long text ends in "…", the code stays. */}
        <span className="offer-text">{text}<span className="offer-with"> with code</span></span>
        <button type="button" className="offer-code" aria-label={`Copy code ${code}`} onClick={async () => {
          try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* copying isn't allowed here */ }
        }}>
          {code}
          <span className="offer-copy">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
    </div>
  );
}

/** A discount code with a Copy button, used on the sale banner. */
export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="offer-code ho-code" aria-label={`Copy code ${code}`} onClick={async () => {
      try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* copying isn't allowed here */ }
    }}>
      <span className="ho-code-l">Use code</span>{code}
      <span className="offer-copy">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

/** The search icon in the phone header. It opens the search field under the header and puts the cursor in it;
 * computers keep the search bar in the header and never see this button. */
export function SearchToggle() {
  const [open, setOpen] = useState(false);
  const path = useShopPath();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.querySelector(".site-header")?.classList.toggle("search-open", open);
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <button type="button" className="icon search-tog" aria-label={open ? "Close search" : "Search"} aria-expanded={open} onClick={() => {
      const next = !open;
      // Shown and focused within the tap itself, so phones open the keyboard straight away.
      document.querySelector(".site-header")?.classList.toggle("search-open", next);
      if (next) document.querySelector<HTMLInputElement>(".site-header .search-row input")?.focus();
      setOpen(next);
    }}>
      {open
        ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>}
    </button>
  );
}

/** The promises under the header. Computers show them all in a row; phones show one at a time, changing every few
 * seconds (or just the first, for people who turn off motion). */
export function Perks({ items }: { items: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % items.length), 4000);
    return () => window.clearInterval(id);
  }, [items.length]);
  return (
    <div className="perks"><div className="wrap">
      {items.map((x, n) => <span key={x} className={n === i ? "on" : undefined}>{x}</span>)}
    </div></div>
  );
}
