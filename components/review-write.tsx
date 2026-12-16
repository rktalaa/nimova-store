"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type State = { link?: string; reviewed?: boolean; bought: boolean; signedIn: boolean };

/** "Share your thoughts" box. Asks the server who is looking, since the product page itself is the same for everyone. */
export function ReviewWrite({ productId }: { productId: number }) {
  const [w, setW] = useState<State>({ bought: false, signedIn: false });
  useEffect(() => {
    let on = true;
    fetch(`/api/reviews/write-state?product=${productId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null)).then((x) => { if (on && x) setW(x); }).catch(() => {});
    return () => { on = false; };
  }, [productId]);
  return (
    <div className="rv-write">
      <h3>Share your thoughts</h3>
      {w.link ? (<><p className="date">You bought this. Tell other parents how it went.</p><Link className="btn alt" href={w.link}>Write a review</Link></>)
        : w.reviewed ? <p className="date">Thanks, you&apos;ve already reviewed this product.</p>
        : w.signedIn ? <p className="date">You can review this product once an order with it has been delivered to you.</p>
        : <p className="date">Bought it? <Link href="/account/login">Sign in</Link> to review it once it&apos;s delivered, or use the link in your delivery email.</p>}
    </div>
  );
}
