"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "./cart";

export function CartLink() {
  const { count } = useCart();
  return (
    <Link className="icon" href="/cart" aria-label={`Cart, ${count} items`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5 8h14l-1 13H6z" /><path d="M9 8a3 3 0 0 1 6 0" /></svg>
      {count > 0 && <span className="count">{count}</span>}
    </Link>
  );
}

export function CountryPicker({ current, options }: { current: string; options: { code: string; currency: string; name: string }[] }) {
  const router = useRouter();
  return (
    <select aria-label="Country and currency" defaultValue={current} onChange={async (e) => {
      await fetch("/api/country", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ country: e.target.value }) });
      router.refresh();
    }}>
      {options.map((o) => <option key={o.code} value={o.code}>{o.code} · {o.currency}</option>)}
    </select>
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
