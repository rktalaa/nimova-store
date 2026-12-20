"use client";
import { useState } from "react";

/** Shown in place of Add to cart when a product is sold out: a disabled button and an email signup. */
export function BackInStock({ handle }: { handle: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | string>("idle");
  return (
    <div className="bis">
      <button type="button" className="btn" disabled>Sold out</button>
      {state === "done" ? (
        <p className="bis-done" role="status">Thanks. We&apos;ll email you once when it&apos;s back.</p>
      ) : (
        <form onSubmit={async (e) => {
          e.preventDefault();
          const email = String(new FormData(e.currentTarget).get("email") ?? "");
          setState("busy");
          const res = await fetch("/api/back-in-stock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle, email }) }).catch(() => null);
          if (res?.ok) setState("done");
          else setState((await res?.json().catch(() => null))?.error ?? "That didn't work. Try again.");
        }}>
          <label htmlFor={`bis-${handle}`}>Email me when it&apos;s back in stock</label>
          <div className="bis-row">
            <input id={`bis-${handle}`} type="email" name="email" required placeholder="Email address" autoComplete="email" maxLength={200} />
            <button className="btn alt" type="submit" disabled={state === "busy"}>{state === "busy" ? "Saving…" : "Notify me"}</button>
          </div>
          {state !== "idle" && state !== "busy" && <p className="err" role="alert">{state}</p>}
        </form>
      )}
    </div>
  );
}
