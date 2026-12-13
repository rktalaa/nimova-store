"use client";
import { useState } from "react";

/** "Helpful (3)". One vote per shopper; the store remembers it with a cookie. */
export function HelpfulButton({ id, count }: { id: number; count: number }) {
  const [n, setN] = useState(count);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  async function vote() {
    if (state !== "idle") return;
    setState("busy");
    try {
      const res = await fetch("/api/reviews/helpful", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const j = (await res.json().catch(() => ({}))) as { helpful?: number };
      if (res.ok && typeof j.helpful === "number") setN(j.helpful);
      setState("done");
    } catch {
      setState("idle");
    }
  }
  return (
    <p className="rv-help">
      {state === "done" ? <span>Thanks for your feedback</span>
        : <button type="button" className="btn alt sm" onClick={vote} disabled={state === "busy"}>Helpful</button>}
      {n > 0 && <span className="date">{n} {n === 1 ? "person" : "people"} found this helpful</span>}
    </p>
  );
}
