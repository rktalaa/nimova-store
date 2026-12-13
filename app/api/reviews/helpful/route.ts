import { NextResponse, type NextRequest } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";

const COOKIE = "nimova_vid";

/** Counts one "helpful" per browser per review, for approved reviews only. */
export async function POST(req: NextRequest) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: unknown };
  const reviewId = Number(id);
  if (!Number.isInteger(reviewId) || reviewId <= 0) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const [r] = await db().select({ id: t.reviews.id }).from(t.reviews).where(and(eq(t.reviews.id, reviewId), eq(t.reviews.status, "approved")));
  if (!r) return NextResponse.json({ error: "not found" }, { status: 404 });
  let vid = req.cookies.get(COOKIE)?.value;
  const fresh = !vid || !/^[\w-]{16,64}$/.test(vid);
  if (fresh) vid = randomBytes(18).toString("base64url");
  const voter = createHash("sha256").update(`vote.${vid}.${process.env.SESSION_SECRET ?? ""}`).digest("hex");
  const added = await db().insert(t.reviewVotes).values({ reviewId, voter }).onConflictDoNothing().returning({ reviewId: t.reviewVotes.reviewId });
  let helpful: number;
  if (added.length) {
    [{ helpful }] = await db().update(t.reviews).set({ helpful: sql`${t.reviews.helpful} + 1` }).where(eq(t.reviews.id, reviewId)).returning({ helpful: t.reviews.helpful });
  } else {
    [{ helpful }] = await db().select({ helpful: t.reviews.helpful }).from(t.reviews).where(eq(t.reviews.id, reviewId));
  }
  const res = NextResponse.json({ helpful });
  if (fresh) res.cookies.set(COOKIE, vid!, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 86400 });
  return res;
}
