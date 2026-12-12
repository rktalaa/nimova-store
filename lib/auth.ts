import { cookies } from "next/headers";
import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "nimova_session";
const DAY = 24 * 60 * 60;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters).");
  return s;
}

export const hashCode = (email: string, code: string) =>
  createHash("sha256").update(`${email.toLowerCase()}:${code}:${secret()}`).digest("hex");

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

/** Cookie value: "<customerId>.<expiry>.<signature>". */
export function sessionValue(customerId: number) {
  const body = `${customerId}.${Math.floor(Date.now() / 1000) + 30 * DAY}`;
  return `${body}.${sign(body)}`;
}

export async function currentCustomerId(): Promise<number | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split(".");
  if (!id || !exp || !sig) return null;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return Number(id);
}

export const sessionCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 30 * DAY,
};
