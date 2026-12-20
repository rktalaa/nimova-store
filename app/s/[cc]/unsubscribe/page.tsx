import Link from "next/link";
import type { Metadata } from "next";
import { validUnsubscribe } from "@/lib/marketing";

/** Depends on the link in the email, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

/** Asks before unsubscribing: mail apps open links to check them, and that alone shouldn't unsubscribe anyone. */
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ e?: string; s?: string; done?: string; bad?: string }> }) {
  const { e = "", s = "", done, bad } = await searchParams;
  const ok = !!e && !!s && validUnsubscribe(e, s);
  return (
    <div className="wrap"><section className="band cx-narrow">
      <h1>Email preferences</h1>
      {done ? (<>
        <p>{e ? <><b>{e}</b> is unsubscribed.</> : "You're unsubscribed."} You won&apos;t get newsletters or cart reminders from Nimova any more. Order emails still come, so you know where your parcel is.</p>
        <p className="date">Changed your mind? Sign up again at the bottom of any page, or in My account.</p>
        <Link className="btn alt" href="/">Back to the shop</Link>
      </>) : ok && !bad ? (
        <form action="/api/newsletter/unsubscribe" method="post">
          <p>Stop newsletters and cart reminders to <b>{e}</b>? Order emails still come.</p>
          <input type="hidden" name="e" value={e} />
          <input type="hidden" name="s" value={s} />
          <input type="hidden" name="from" value="page" />
          <button className="btn">Unsubscribe</button>
        </form>
      ) : (<>
        <p>That link isn&apos;t valid any more. Use the unsubscribe link in your latest email from us, or sign in to My account to change your preferences.</p>
        <Link className="btn alt" href="/account">My account</Link>
      </>)}
    </section></div>
  );
}
