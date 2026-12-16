"use client";
import { useEffect, useState } from "react";

/** Load timings, shown only when the address has ?perf=1. Used to measure the store's speed. */
export function PerfProbe() {
  const [out, setOut] = useState("");
  useEffect(() => {
    if (!location.search.includes("perf=1")) return;
    let lcp = 0;
    try {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch { /* not supported */ }
    const report = () => {
      const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const kb = (b: number) => Math.round(b / 1024);
      const imgs = res.filter((r) => r.initiatorType === "img" || /\/media\/|\/_next\/image|\/img\//.test(r.name));
      const js = res.filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"));
      const slow = [...res].sort((a, b) => b.duration - a.duration).slice(0, 5)
        .map((r) => `${Math.round(r.duration)}ms ${kb(r.transferSize || r.encodedBodySize)}KB ${r.name.replace(location.origin, "").slice(0, 70)}`);
      setOut([
        `ttfb_ms=${n ? Math.round(n.responseStart - n.startTime) : -1}`,
        `html_kb=${n ? kb(n.encodedBodySize) : -1}`,
        `dcl_ms=${n ? Math.round(n.domContentLoadedEventEnd) : -1}`,
        `load_ms=${n ? Math.round(n.loadEventEnd) : -1}`,
        `lcp_ms=${Math.round(lcp)}`,
        `images=${imgs.length} images_kb=${kb(imgs.reduce((a, r) => a + (r.encodedBodySize || r.transferSize), 0))}`,
        `js_files=${js.length} js_kb=${kb(js.reduce((a, r) => a + (r.encodedBodySize || r.transferSize), 0))}`,
        `slowest: ${slow.join(" | ")}`,
      ].join("\n"));
    };
    if (document.readyState === "complete") setTimeout(report, 1500);
    else addEventListener("load", () => setTimeout(report, 1500), { once: true });
  }, []);
  if (!out) return null;
  return <pre id="perf-probe" style={{ position: "fixed", left: 0, bottom: 0, zIndex: 9999, background: "#fff", color: "#000", fontSize: 11, padding: 8, margin: 0, maxWidth: "100vw", whiteSpace: "pre-wrap" }}>{out}</pre>;
}
