import { NextResponse } from "next/server";
import { unsubscribe, validUnsubscribe } from "@/lib/marketing";

/**
 * Unsubscribes from marketing emails. Takes the signed link from an email: mail apps post to it straight away
 * (one-click unsubscribe); the /unsubscribe page posts to it from a form and is sent back with ?done=1.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  let e = url.searchParams.get("e") ?? "";
  let s = url.searchParams.get("s") ?? "";
  const form = await req.formData().catch(() => null);
  if (form?.get("e")) { e = String(form.get("e")); s = String(form.get("s") ?? ""); }
  const fromPage = form?.get("from") === "page";
  if (!e || !validUnsubscribe(e, s)) {
    return fromPage ? NextResponse.redirect(new URL("/unsubscribe?bad=1", req.url), 303) : NextResponse.json({ error: "That link isn't valid." }, { status: 400 });
  }
  await unsubscribe(e);
  return fromPage
    ? NextResponse.redirect(new URL(`/unsubscribe?done=1&e=${encodeURIComponent(e.toLowerCase())}`, req.url), 303)
    : NextResponse.json({ ok: true });
}
