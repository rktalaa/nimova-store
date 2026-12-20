"use client";
import Link from "next/link";
import { useState } from "react";
import type { Address } from "@/db/schema";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useCart } from "@/components/cart";
import type { ClientCatalog } from "@/lib/catalog-for-client";
import { totalsFor } from "@/lib/totals";
import { arrivalWindow, money } from "@/lib/money";
import type { SiteOffer } from "@/lib/discount-math";
import { CodeBox, useSavedDiscount } from "@/components/discount-box";
import { addressRule } from "@/lib/address-rules";

let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = (key: string) => (stripePromise ??= loadStripe(key));

/** A signed-in shopper's email and the addresses from their past orders, to fill the form in. */
export type SavedDetails = { email: string; addresses: Address[] };

export function CheckoutForm({ catalog, publishableKey, offer, saved, returns }: {
  catalog: ClientCatalog; publishableKey: string; offer?: SiteOffer | null; saved?: SavedDetails | null; returns: string;
}) {
  const { lines, ready } = useCart();
  const [method, setMethod] = useState<"stripe" | "cod">(publishableKey || !catalog.country.codEnabled ? "stripe" : "cod");
  const c = catalog.country;
  // A code applied in the cart comes along; it is checked again here, and again on the server with the order.
  const { rule, setRule, note } = useSavedDiscount(c.code, true);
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
      <CodeBox country={c.code} currency={c.currency} rule={rule} setRule={setRule} short={t.discountShort} offer={offer} saving={t.discount} note={note} />
    </aside>
  );

  const soldOut = t.priced.filter((l) => l.soldOut).map((l) => l.title);
  const form = <Form catalog={catalog} method={method} setMethod={setMethod} total={t.total} stripeOn={!!publishableKey} discountCode={rule && !t.discountShort ? rule.code : undefined}
    saved={saved} returns={returns} soldOut={soldOut} />;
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

const NOTE_MAX = 300; // same limit as the server (lib/orders.ts)
const addressLine = (a: Address) => [`${a.firstName} ${a.lastName}`.trim(), a.line1, a.line2, a.city].filter(Boolean).join(", ");

function Form({ catalog, method, setMethod, total, stripeOn, discountCode, saved, returns, soldOut }: {
  catalog: ClientCatalog; method: "stripe" | "cod"; setMethod: (m: "stripe" | "cod") => void; total: number; stripeOn: boolean; discountCode?: string;
  saved?: SavedDetails | null; returns: string; soldOut: string[];
}) {
  const c = catalog.country;
  const ar = addressRule(c.code);
  const { lines } = useCart();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const book = saved?.addresses ?? [];
  const [pick, setPick] = useState(book.length ? 0 : -1); // which saved address fills the form; -1 = a new one
  const a: Partial<Address> = pick >= 0 ? book[pick] : {};
  const [gift, setGift] = useState(false);
  // useStripe/useElements only work inside <Elements>; outside they return null.
  const stripe = useStripeSafe();
  const elements = useElementsSafe();

  /** Remembers the checkout once an email is typed, for one cart reminder if no order follows (only while those are on). */
  function rememberDraft(form: HTMLFormElement | null) {
    if (!form) return;
    const f = new FormData(form);
    const email = String(f.get("email") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !lines.length) return;
    fetch("/api/checkout/draft", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ email, country: c.code, firstName: String(f.get("firstName") ?? "").trim() || undefined, items: lines.map((l) => ({ handle: l.handle, quantity: l.quantity })) }),
    }).catch(() => { /* only a reminder */ });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const f = new FormData(e.currentTarget);
      const v = (k: string) => String(f.get(k) ?? "").trim();
      if (soldOut.length) throw new Error("Something in your cart is sold out. Go back to your cart to remove it.");
      if (f.get("terms") !== "on") throw new Error("Please tick the box to agree to our Terms of service and Privacy policy.");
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
          acceptTerms: true,
          deliveryNote: v("deliveryNote") || undefined,
          isGift: gift,
          giftNote: (gift && v("giftNote")) || undefined,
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
      {soldOut.length > 0 && (
        <p className="err" role="alert">{soldOut.join(", ")} {soldOut.length === 1 ? "is" : "are"} sold out for delivery to {c.name}. <Link href="/cart">Go back to your cart</Link> to remove {soldOut.length === 1 ? "it" : "them"} or save for later.</p>
      )}
      <fieldset><legend>Contact</legend><div className="fields">
        <label className="sm w">Email<input type="email" name="email" required autoComplete="email" defaultValue={saved?.email} onBlur={(e) => rememberDraft(e.currentTarget.form)} /></label>
        <label className="sm w">Mobile<input key={`p${pick}`} name="phone" type="tel" required autoComplete="tel" placeholder={ar.phoneExample} defaultValue={a.phone} /></label>
      </div></fieldset>
      <fieldset><legend>Delivery</legend>
        {book.length > 0 && (
          <label className="sm w cx-book">Saved addresses
            <select className="f" value={pick} onChange={(e) => setPick(Number(e.target.value))}>
              {book.map((x, i) => <option key={i} value={i}>{addressLine(x)}</option>)}
              <option value={-1}>A new address</option>
            </select>
          </label>
        )}
        <div className="fields" key={`a${pick}`}>
          <label className="sm">First name<input name="firstName" required autoComplete="given-name" defaultValue={a.firstName} onBlur={(e) => rememberDraft(e.currentTarget.form)} /></label>
          <label className="sm">Last name<input name="lastName" required autoComplete="family-name" defaultValue={a.lastName} /></label>
          <label className="sm w">Address<input name="line1" required autoComplete="address-line1" defaultValue={a.line1} /></label>
          <label className="sm w">Apartment, villa, building (optional)<input name="line2" autoComplete="address-line2" defaultValue={a.line2} /></label>
          <label className="sm">City<input name="city" required autoComplete="address-level2" defaultValue={a.city} /></label>
          <label className="sm">{ar.region.label}{ar.region.required ? "" : " (optional)"}<input name="region" required={ar.region.required} autoComplete="address-level1" defaultValue={a.region} /></label>
          <label className="sm">{ar.postcode.label}{ar.postcode.required ? "" : " (optional)"}<input name="postcode" required={ar.postcode.required} pattern={ar.postcode.pattern} title={ar.postcode.hint} inputMode={ar.postcode.pattern ? "numeric" : undefined} autoComplete="postal-code" defaultValue={a.postcode} /></label>
          <label className="sm">Country<input value={c.name} readOnly /></label>
        </div>
        <div className="fields cx-notes">
          <label className="sm w">Delivery instructions (optional)
            <textarea name="deliveryNote" rows={2} maxLength={NOTE_MAX} placeholder="For example: call when you arrive, leave with the building guard" />
          </label>
          <label className="cx-tick w"><input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} />
            <span>This is a gift<small>We leave the prices and invoice out of the parcel.</small></span></label>
          {gift && (
            <label className="sm w">Gift note (optional)
              <textarea name="giftNote" rows={3} maxLength={NOTE_MAX} placeholder="A short message to go in the parcel" />
            </label>
          )}
        </div>
      </fieldset>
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
      <label className="cx-tick cx-terms"><input type="checkbox" name="terms" required />
        <span>I agree to the <Link href="/policies/terms-of-service" target="_blank">Terms of service</Link> and <Link href="/policies/privacy-policy" target="_blank">Privacy policy</Link></span></label>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" style={{ width: "100%" }} disabled={busy || soldOut.length > 0 || (method === "stripe" && !stripeOn)}>
        {busy ? "Placing order…" : `${method === "cod" ? "Place order" : "Pay"} · ${money(total, c.currency)}`}
      </button>
      <p className="cx-returns">{returns} See our <Link href="/policies/refund-policy">returns policy</Link>.</p>
    </form>
  );
}

function useStripeSafe() { try { return useStripe(); } catch { return null; } }
function useElementsSafe() { try { return useElements(); } catch { return null; } }
