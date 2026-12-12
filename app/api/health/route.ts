// Shows only which kind of Stripe key is set (missing, test or live), never the key itself.
export const dynamic = "force-dynamic";
const kind = (k: string | undefined) => (!k ? "missing" : /_test_/.test(k) ? "test" : /_live_/.test(k) ? "live" : "other");
export function GET() {
  return Response.json({
    secretKey: kind(process.env.STRIPE_SECRET_KEY),
    publishableKey: kind(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY),
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ? "set" : "missing",
    liveAllowed: process.env.ALLOW_LIVE_PAYMENTS === "true",
  });
}
