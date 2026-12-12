"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { handle: string; quantity: number };
type Cart = {
  lines: CartLine[]; count: number; ready: boolean;
  add: (handle: string, quantity?: number) => void;
  setQuantity: (handle: string, quantity: number) => void;
  clear: () => void;
};

const KEY = "nimova-cart";
const CartContext = createContext<Cart | null>(null);

/** The cart lives in the browser; prices are always worked out again on the server at checkout. */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setLines(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* empty cart */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode */ }
  }, [lines, ready]);

  const add = useCallback((handle: string, quantity = 1) => setLines((ls) => {
    const had = ls.find((l) => l.handle === handle);
    return had ? ls.map((l) => (l.handle === handle ? { ...l, quantity: Math.min(20, l.quantity + quantity) } : l)) : [...ls, { handle, quantity }];
  }), []);
  const setQuantity = useCallback((handle: string, quantity: number) =>
    setLines((ls) => (quantity < 1 ? ls.filter((l) => l.handle !== handle) : ls.map((l) => (l.handle === handle ? { ...l, quantity: Math.min(20, quantity) } : l)))), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(() => ({ lines, ready, add, setQuantity, clear, count: lines.reduce((a, l) => a + l.quantity, 0) }), [lines, ready, add, setQuantity, clear]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
