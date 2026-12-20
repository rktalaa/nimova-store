"use client";
import { useEffect, useState } from "react";

const TZ = "Asia/Dubai"; // the warehouse's clock: the cut-off is Gulf time
const DAY = 86_400_000;

/** Today's date and time on the Gulf clock, as plain numbers. */
function gulfNow(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(now).map((p) => [p.type, p.value]));
  return { y: +parts.year, m: +parts.month, d: +parts.day, minutes: +parts.hour * 60 + +parts.minute };
}

const fmt = (y: number, m: number, d: number, plus: number) =>
  new Date(Date.UTC(y, m - 1, d) + plus * DAY).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** The delivery dates for an order placed now, and minutes left before the cut-off (0 once it has passed). */
export function estimate(now: Date, minDays: number, maxDays: number, cutoff: string) {
  const [ch, cm] = /^([01]\d|2[0-3]):([0-5]\d)$/.test(cutoff) ? cutoff.split(":").map(Number) : [14, 0];
  const cut = ch * 60 + cm;
  const g = gulfNow(now);
  const start = g.minutes >= cut ? 1 : 0;
  const a = fmt(g.y, g.m, g.d, start + minDays), b = fmt(g.y, g.m, g.d, start + maxDays);
  return { range: a === b ? a : `${a} to ${b}`, left: Math.max(0, cut - g.minutes) };
}

/**
 * "Order today, get it Mon 21 Dec to Wed 23 Dec". Worked out in the shopper's browser, because the page itself is
 * cached for a few minutes. Delivery days are calendar days from dispatch; orders after the cut-off leave the next day.
 */
export function DeliveryEstimate({ country, minDays, maxDays, cutoff }: { country: string; minDays: number; maxDays: number; cutoff: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!now) return <span>Delivery to <b>{country}</b> in <b>{minDays === maxDays ? minDays : `${minDays} to ${maxDays}`} {maxDays === 1 ? "day" : "days"}</b></span>;
  const { range, left } = estimate(now, minDays, maxDays, cutoff);
  return (
    <span>
      Order today, get it <b>{range}</b> in {country}
      {left > 0 && left <= 6 * 60 && <small className="eta-left"> Order within {left >= 60 ? `${Math.floor(left / 60)} h ` : ""}{left % 60} min for these dates.</small>}
    </span>
  );
}
