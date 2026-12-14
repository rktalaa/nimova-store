import { keysMatch, stripeReady } from "@/lib/stripe";

// Shows only whether each setting is there (and which kind of Stripe key), never a value.
export const dynamic = "force-dynamic";
const kind = (k: string | undefined) => (!k ? "missing" : /_test_/.test(k) ? "test" : /_live_/.test(k) ? "live" : "other");
export function GET() {
  return Response.json({
    secretKey: kind(process.env.STRIPE_SECRET_KEY),
    publishableKey: kind(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY),
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ? "set" : "missing",
    keysMatch: keysMatch(),
    liveAllowed: process.env.ALLOW_LIVE_PAYMENTS === "true",
    cardsOn: stripeReady(),
    adminPassword: !process.env.ADMIN_PASSWORD ? "missing" : process.env.ADMIN_PASSWORD.length >= 12 ? "set" : "too short",
    imageUploads: process.env.BLOB_READ_WRITE_TOKEN ? "set" : "missing",
    adminHost: process.env.ADMIN_HOST ? "set" : "missing",
    sessionSecret: !process.env.SESSION_SECRET ? "missing" : process.env.SESSION_SECRET.length >= 16 ? "set" : "too short",
  });
}
