import Stripe from "stripe";

let client: Stripe | null = null;

export function stripe() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  client = new Stripe(key);
  return client;
}

// The publishable key is only read on the server, so either name works.
export const publishableKey = () => process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY || "";
export const stripeReady = () => !!process.env.STRIPE_SECRET_KEY && !!publishableKey();
