"use client";
import { useEffect, useState } from "react";
import { importShopifyContent } from "../import-actions";

type Item = { handle: string; title: string };
type Data = { posts?: Item[]; pages?: Item[]; policies?: Item[] };

export function ImportContent() {
  const [raw, setRaw] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    try {
      const text = decodeURIComponent(hash);
      setData(JSON.parse(text));
      setRaw(text);
    } catch {
      setResult("The content in this link could not be read.");
    }
    history.replaceState(null, "", window.location.pathname); // keep the address short
  }, []);

  if (!data) return <p>{result || "Nothing to import yet. This page opens with the content filled in from the Shopify admin."}</p>;
  const groups: [string, Item[]][] = [["Journal posts", data.posts ?? []], ["Pages", data.pages ?? []], ["Policies", data.policies ?? []]];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {groups.map(([label, list]) => list.length > 0 && (
        <details key={label}><summary><b>{label}</b>: {list.length}</summary>
          <ul>{list.map((x) => <li key={x.handle}>{x.title}</li>)}</ul>
        </details>
      ))}
      {result ? <p role="status"><b>{result}</b></p> : (
        <button className="btn" disabled={busy} onClick={async () => {
          setBusy(true);
          const r = await importShopifyContent(raw).catch(() => ({ ok: false, message: "The import did not finish. Try again." }));
          setResult(r.message);
          setBusy(false);
        }}>{busy ? "Importing, this takes a minute…" : "Import"}</button>
      )}
    </div>
  );
}
