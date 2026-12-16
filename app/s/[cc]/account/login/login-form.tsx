"use client";
import { useState } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [testCode, setTestCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: object) {
    setBusy(true); setError("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error ?? "Something went wrong."); return null; }
    return data;
  }

  return (
    <form className="fields" onSubmit={async (e) => {
      e.preventDefault();
      if (!sent) {
        const d = await post("/api/auth/request", { email });
        if (d) { setSent(true); setTestCode(d.testCode ?? ""); }
        return;
      }
      const code = String(new FormData(e.currentTarget).get("code") ?? "");
      if (await post("/api/auth/verify", { email, code })) window.location.href = "/account";
    }}>
      <label className="sm w">Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} readOnly={sent} autoComplete="email" /></label>
      {sent && <label className="sm w">Code from your email<input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" autoFocus /></label>}
      {testCode && <p className="off w">Test site: your code is <b>{testCode}</b>. On the live site it only goes by email.</p>}
      {error && <p className="err w" role="alert">{error}</p>}
      <div className="w"><button className="btn" disabled={busy}>{sent ? "Sign in" : "Email me a code"}</button></div>
    </form>
  );
}
