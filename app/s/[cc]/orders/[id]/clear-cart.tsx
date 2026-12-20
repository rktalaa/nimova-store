"use client";
import { useEffect } from "react";
import { useCart } from "@/components/cart";
import { forgetDiscount } from "@/components/discount-box";

export function ClearCart() {
  const { clear, ready } = useCart();
  useEffect(() => { if (ready) { clear(); forgetDiscount(); } }, [ready, clear]);
  return null;
}
