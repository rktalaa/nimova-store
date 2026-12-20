"use client";
import { useCallback, useEffect, useState } from "react";
import { describeDiscount, type DiscountRule, type SiteOffer } from "@/lib/discount-math";
import { money } from "@/lib/money";

const KEY = "nimova-discount";
type Saved = { country: string; rule: DiscountRule };

/**
 * The discount code the shopper applied, kept in this browser so a code added in the cart carries into checkout.
 * It is only a preview: checkout checks the code again on the server before taking the order.
 * With `recheck`, a saved code is checked again on load (it may have run out), and dropped with a note if it no longer works.
 */
export function useSavedDiscount(country: string, recheck = false) {
  const [rule, setRuleState] = useState<DiscountRule | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    let saved: Saved | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { /* none */ }
    if (!saved?.rule?.code || saved.country !== country) return;
    setRuleState(saved.rule);
    if (!recheck) return;
    fetch("/api/discount", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: saved.rule.code, country }) })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.rule) { setRuleState(data.rule); return; }
        if (res.status === 400) {
          setRuleState(null);
          try { localStorage.removeItem(KEY); } catch { /* private mode */ }
          setNote(`Code ${saved!.rule.code} was taken off: ${data.error ?? "it isn't valid any more."}`);
        }
      })
      .catch(() => { /* keep it; checkout checks again */ });
  }, [country, recheck]);
  const setRule = useCallback((r: DiscountRule | null) => {
    setRuleState(r);
    setNote("");
    try { if (r) localStorage.setItem(KEY, JSON.stringify({ country, rule: r })); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  }, [country]);
  return { rule, setRule, note };
}

/** Forgets the code once an order is placed. */
export function forgetDiscount() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } }

/** Type a code and apply it, or tap the store's current offer. Shows the code and what it takes off once applied. */
export function CodeBox({ country, currency, rule, setRule, short, offer, saving, note }: {
  country: string; currency: string; rule: DiscountRule | null; setRule: (r: DiscountRule | null) => void; short: number;
  offer?: SiteOffer | null; saving?: number; note?: string;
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
    <div className="cx-code">
      <p style={{ margin: 0 }}>
        <b>{rule.code}</b> · {describeDiscount(rule, (m) => money(m, currency))}
        {saving ? <> · you save {money(saving, currency)}</> : null}{" "}
        <button type="button" className="link" onClick={() => setRule(null)}>Remove</button>
      </p>
      {short > 0 && <p className="err" style={{ margin: "4px 0 0" }}>Add {money(short, currency)} more to use this code.</p>}
    </div>
  );
  return (
    <div className="cx-code">
      <div style={{ display: "flex", gap: 8 }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} placeholder="Discount code" aria-label="Discount code" maxLength={40} style={{ flex: 1, minWidth: 0 }} />
        <button type="button" className="btn alt sm" onClick={() => apply()} disabled={busy || !code.trim()}>{busy ? "…" : "Apply"}</button>
      </div>
      {offer && !err && (
        <button type="button" className="offer-use" onClick={() => apply(offer.code)} disabled={busy}>
          <span className="offer-tag">{offer.code}</span><span>{offer.text}</span><b>Apply</b>
        </button>
      )}
      {(err || note) && <p className="err" role="alert" style={{ margin: "4px 0 0" }}>{err || note}</p>}
    </div>
  );
}
