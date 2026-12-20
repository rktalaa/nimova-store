"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { handle: string; quantity: number };
type Cart = {
  lines: CartLine[]; count: number; ready: boolean;
  add: (handle: string, quantity?: number) => void;
  setQuantity: (handle: string, quantity: number) => void;
  clear: () => void;
  /** Lines put aside with "Save for later". They stay in this browser and aren't part of the order. */
  saved: CartLine[];
  saveForLater: (handle: string) => void;
  moveToCart: (handle: string) => void;
  removeSaved: (handle: string) => void;
};

const KEY = "nimova-cart";
const SAVED_KEY = "nimova-saved";
const CartContext = createContext<Cart | null>(null);

const read = (key: string): CartLine[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((l) => l && typeof l.handle === "string" && Number.isInteger(l.quantity) && l.quantity > 0) : [];
  } catch { return []; }
};
const write = (key: string, v: CartLine[]) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };
const merge = (ls: CartLine[], handle: string, quantity: number) => {
  const had = ls.find((l) => l.handle === handle);
  return had ? ls.map((l) => (l.handle === handle ? { ...l, quantity: Math.min(20, l.quantity + quantity) } : l)) : [...ls, { handle, quantity: Math.min(20, quantity) }];
};

/** The cart lives in the browser; prices are always worked out again on the server at checkout. */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [saved, setSaved] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(read(KEY));
    setSaved(read(SAVED_KEY));
    setReady(true);
  }, []);
  useEffect(() => { if (ready) write(KEY, lines); }, [lines, ready]);
  useEffect(() => { if (ready) write(SAVED_KEY, saved); }, [saved, ready]);

  const add = useCallback((handle: string, quantity = 1) => setLines((ls) => merge(ls, handle, quantity)), []);
  const setQuantity = useCallback((handle: string, quantity: number) =>
    setLines((ls) => (quantity < 1 ? ls.filter((l) => l.handle !== handle) : ls.map((l) => (l.handle === handle ? { ...l, quantity: Math.min(20, quantity) } : l)))), []);
  const clear = useCallback(() => setLines([]), []);
  const saveForLater = useCallback((handle: string) => {
    const line = lines.find((l) => l.handle === handle);
    if (!line) return;
    setLines((ls) => ls.filter((l) => l.handle !== handle));
    setSaved((ss) => [{ handle, quantity: line.quantity }, ...ss.filter((s) => s.handle !== handle)]);
  }, [lines]);
  const moveToCart = useCallback((handle: string) => {
    const line = saved.find((l) => l.handle === handle);
    if (!line) return;
    setSaved((ss) => ss.filter((s) => s.handle !== handle));
    setLines((ls) => merge(ls, handle, line.quantity));
  }, [saved]);
  const removeSaved = useCallback((handle: string) => setSaved((ss) => ss.filter((s) => s.handle !== handle)), []);

  const value = useMemo(() => ({
    lines, ready, add, setQuantity, clear, count: lines.reduce((a, l) => a + l.quantity, 0), saved, saveForLater, moveToCart, removeSaved,
  }), [lines, ready, add, setQuantity, clear, saved, saveForLater, moveToCart, removeSaved]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
