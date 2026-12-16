"use client";
import Link from "next/link";
import { useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useCart } from "@/components/cart";
import type { ClientCatalog } from "@/lib/catalog-for-client";
import { totalsFor } from "@/lib/totals";
import { arrivalWindow, money } from "@/lib/money";
import { describeDiscount, type DiscountRule, type SiteOffer } from "@/lib/discount-math";
import { addressRule } from "@/lib/address-rules";

let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = (key: string) => (stripePromise ??= loadStripe(key));

export function CheckoutForm({ catalog, publishableKey, offer }: { catalog: ClientCatalog; publishableKey: string; offer?: SiteOffer | null }) {
  const { lines, ready } = useCart();
  const [method, setMethod] = useState<"stripe" | "cod">(publishableKey || !catalog.country.codEnabled ? "stripe" : "cod");
  const [rule, setRule] = useState<DiscountRule | null>(null);
  const c = catalog.country;
  const t = totalsFor(catalog, lines, method === "cod", rule);

  if (!ready) return <div className="wrap empty" />;
  if (!t.priced.length) return <div className="wrap empty"><h1>Your cart is empty</h1><Link className="btn" href="/collections/all">Continue shopping</Link></div>;
  if (!c.enabled) return <div className="wrap"><p className="off">We don&apos;t ship to {c.name} yet.</p></div>;

  const summary = (
    <aside className="box sum" style={{ alignSelf: "start" }}>
      <h3>Order</h3>
      {t.priced.map((l) => <div key={l.handle}><span>{l.quantity} × {l.title}</span><span>{money(l.price * l.quantity, c.currency)}</span></div>)}
      {t.discount > 0 && <div><span>Discount ({rule!.code})</span><span>−{money(t.discount, c.currency)}</span></div>}
      <div><span>Delivery</span><span>{t.shipping ? money(t.shipping, c.currency) : "Free"}</span></div>
      {t.codFee > 0 && <div><span>Cash on delivery fee</span><span>{money(t.codFee, c.currency)}</span></div>}
      <div className="tot"><span>Total</span><span>{money(t.total, c.currency)}</span></div>
      <p className="date">Arrives {arrivalWindow(c.tatMinDays, c.tatMaxDays)}</p>
      <CodeBox country={c.code} currency={c.currency} rule={rule} setRule={setRule} short={t.discountShort} offer={offer} />
    </aside>
  );

  const form = <Form catalog={catalog} method={method} setMethod={setMethod} total={t.total} stripeOn={!!publishableKey} discountCode={rule && !t.discountShort ? rule.code : undefined} />;
  return (
    <div className="wrap"><div className="two">
      {publishableKey && method === "stripe" ? (
        <Elements stripe={getStripe(publishableKey)} options={{
          mode: "payment", amount: t.total, currency: c.currency.toLowerCase(),
          appearance: { theme: "stripe", variables: { colorPrimary: "#151515", borderRadius: "10px" } },
        }}>{form}</Elements>
      ) : form}
      {summary}
    </div></div>
  );
}

function CodeBox({ country, currency, rule, setRule, short, offer }: {
  country: string; currency: string; rule: DiscountRule | null; setRule: (r: DiscountRule | null) => void; short: number; offer?: SiteOffer | null;
}) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function apply(typed = code) {
    if (!typed.trim()) return;
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/discount", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: typed, country }) });
      const data = await res.json();
      if (!res.ok) { setErr(data.error ?? "That code isn't valid."); return; }
      setRule(data.rule); setCode("");
    } catch { setErr("Couldn't check the code. Try again."); } finally { setBusy(false); }
  }
  if (rule) return (
    <div style={{ display: "block", marginTop: 8 }}>
      <p style={{ margin: 0 }}><b>{rule.code}</b> · {describeDiscount(rule, (m) => money(m, currency))} <button type="button" className="link" onClick={() => setRule(null)}>Remove</button></p>
      {short > 0 && <p className="err" style={{ margin: "4px 0 0" }}>Add {money(short, currency)} more to use this code.</p>}
    </div>
  );
  return (
    <div style={{ display: "block", marginTop: 8 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} placeholder="Discount code" aria-label="Discount code" maxLength={40} style={{ flex: 1, minWidth: 0 }} />
        <button type="button" className="btn alt sm" onClick={() => apply()} disabled={busy || !code.trim()}>{busy ? "…" : "Apply"}</button>
      </div>
      {offer && !err && (
        <button type="button" className="offer-use" onClick={() => apply(offer.code)} disabled={busy}>
          <span className="offer-tag">{offer.code}</span><span>{offer.text}</span><b>Apply</b>
        </button>
      )}
      {err && <p className="err" role="alert" style={{ margin: "4px 0 0" }}>{err}</p>}
    </div>
  );
}

function Form({ catalog, method, setMethod, total, stripeOn, discountCode }: {
  catalog: ClientCatalog; method: "stripe" | "cod"; setMethod: (m: "stripe" | "cod") => void; total: number; stripeOn: boolean; discountCode?: string;
}) {
  const c = catalog.country;
  const ar = addressRule(c.code);
  const { lines } = useCart();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // useStripe/useElements only work inside <Elements>; outside they return null.
  const stripe = useStripeSafe();
  const elements = useElementsSafe();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const f = new FormData(e.currentTarget);
      const v = (k: string) => String(f.get(k) ?? "").trim();
      if (method === "stripe") {
        if (!stripe || !elements) throw new Error("Payments aren't set up on this site yet.");
        const { error: invalid } = await elements.submit();
        if (invalid) throw new Error(invalid.message);
      }
      const res = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          country: c.code, email: v("email"), paymentMethod: method, discountCode,
          items: lines.map((l) => ({ handle: l.handle, quantity: l.quantity })),
          address: { firstName: v("firstName"), lastName: v("lastName"), line1: v("line1"), line2: v("line2") || undefined, city: v("city"), region: v("region") || undefined, postcode: v("postcode") || undefined, phone: v("phone") },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      if (method === "cod") { window.location.href = data.next; return; }
      const { error: failed } = await stripe!.confirmPayment({
        elements: elements!, clientSecret: data.clientSecret,
        confirmParams: { return_url: new URL(data.next, window.location.origin).toString() },
      });
      if (failed) throw new Error(failed.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h1>Checkout</h1>
      <fieldset><legend>Contact</legend><div className="fields">
        <label className="sm w">Email<input type="email" name="email" required autoComplete="email" /></label>
        <label className="sm w">Mobile<input name="phone" type="tel" required autoComplete="tel" placeholder={ar.phoneExample} /></label>
      </div></fieldset>
      <fieldset><legend>Delivery</legend><div className="fields">
        <label className="sm">First name<input name="firstName" required autoComplete="given-name" /></label>
        <label className="sm">Last name<input name="lastName" required autoComplete="family-name" /></label>
        <label className="sm w">Address<input name="line1" required autoComplete="address-line1" /></label>
        <label className="sm w">Apartment, villa, building (optional)<input name="line2" autoComplete="address-line2" /></label>
        <label className="sm">City<input name="city" required autoComplete="address-level2" /></label>
        <label className="sm">{ar.region.label}{ar.region.required ? "" : " (optional)"}<input name="region" required={ar.region.required} autoComplete="address-level1" /></label>
        <label className="sm">{ar.postcode.label}{ar.postcode.required ? "" : " (optional)"}<input name="postcode" required={ar.postcode.required} pattern={ar.postcode.pattern} title={ar.postcode.hint} inputMode={ar.postcode.pattern ? "numeric" : undefined} autoComplete="postal-code" /></label>
        <label className="sm">Country<input value={c.name} readOnly /></label>
      </div></fieldset>
      <fieldset><legend>Payment</legend><div className="pay">
        {/* Card payments only show once Stripe keys are set in Vercel. */}
        {stripeOn && (<>
          <label className="opt"><input type="radio" name="pm" checked={method === "stripe"} onChange={() => setMethod("stripe")} />
            <span>Card, Apple Pay or Google Pay<small>Apple Pay shows on Apple devices in Safari</small></span></label>
          {method === "stripe" && <PaymentElement options={{ layout: "tabs" }} />}
        </>)}
        {!stripeOn && !c.codEnabled && <p className="off">Payments for {c.name} open soon.</p>}
        {c.codEnabled && (
          <label className="opt"><input type="radio" name="pm" checked={method === "cod"} onChange={() => setMethod("cod")} />
            <span>Cash on delivery<small>{money(c.codFee, c.currency)} fee, pay the courier</small></span></label>
        )}
      </div></fieldset>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" style={{ width: "100%" }} disabled={busy || (method === "stripe" && !stripeOn)}>
        {busy ? "Placing order…" : `${method === "cod" ? "Place order" : "Pay"} · ${money(total, c.currency)}`}
      </button>
    </form>
  );
}

function useStripeSafe() { try { return useStripe(); } catch { return null; } }
function useElementsSafe() { try { return useElements(); } catch { return null; } }
