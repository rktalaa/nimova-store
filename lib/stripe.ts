import Stripe from "stripe";

let client: Stripe | null = null;

// Live keys only work once ALLOW_LIVE_PAYMENTS=true is set, so a test site can never take real money by mistake.
const liveAllowed = () => process.env.ALLOW_LIVE_PAYMENTS === "true";
const isLive = (k: string | undefined) => !!k && /^(sk|rk|pk)_live_/.test(k);

export function stripe() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  if (isLive(key) && !liveAllowed()) throw new Error("Live Stripe keys are blocked until ALLOW_LIVE_PAYMENTS=true is set.");
  client = new Stripe(key);
  return client;
}

// The publishable key is only read on the server, so either name works.
export const publishableKey = () => {
  const k = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY || "";
  return isLive(k) && !liveAllowed() ? "" : k;
};
export const stripeReady = () => !!process.env.STRIPE_SECRET_KEY && !!publishableKey();
