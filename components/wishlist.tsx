"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";

/**
 * The wishlist lives in the browser, like the cart: a list of product web addresses (handles).
 * Every heart and the header link read the same list and update together, also across tabs.
 */
const KEY = "nimova-wishlist";
const EVENT = "nimova-wishlist";
const EMPTY: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

function read(): string[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (raw === cache.raw) return cache.list;
  let list: string[] = EMPTY;
  try { const v = JSON.parse(raw ?? "[]"); if (Array.isArray(v)) list = v.filter((x): x is string => typeof x === "string").slice(0, 100); } catch { /* bad value, start empty */ }
  cache = { raw, list };
  return list;
}
function write(list: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) cb(); };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", onStorage); };
}

export function useWishlist() {
  const list = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    list,
    has: (h: string) => list.includes(h),
    toggle: (h: string) => write(list.includes(h) ? list.filter((x) => x !== h) : [h, ...list]),
    remove: (h: string) => write(list.filter((x) => x !== h)),
    addAll: (hs: string[]) => write([...new Set([...list, ...hs])]),
  };
}

export const HeartIcon = ({ on, size = 20 }: { on?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden>
    <path d="M12 20s-7-4.4-9.2-8.6C1.3 8.4 3 5 6.4 5c2 0 3.3 1.1 4.1 2.3h3C14.3 6.1 15.6 5 17.6 5 21 5 22.7 8.4 21.2 11.4 19 15.6 12 20 12 20z" />
  </svg>
);

/** The heart on product cards and the product page. */
export function WishButton({ handle, title, className = "wish-btn" }: { handle: string; title: string; className?: string }) {
  const w = useWishlist();
  const on = w.has(handle);
  return (
    <button type="button" className={on ? `${className} on` : className} aria-pressed={on}
      aria-label={on ? `Remove ${title} from your wishlist` : `Save ${title} to your wishlist`} onClick={() => w.toggle(handle)}>
      <HeartIcon on={on} />
    </button>
  );
}

/** The heart in the header, with how many products are saved. */
export function WishlistLink({ className = "icon wish" }: { className?: string }) {
  const { list } = useWishlist();
  return (
    <Link className={className} href="/wishlist" aria-label={`Wishlist, ${list.length} saved`}>
      <HeartIcon size={22} />
      {list.length > 0 && <span className="count">{list.length}</span>}
    </Link>
  );
}
