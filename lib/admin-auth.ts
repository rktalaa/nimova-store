import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "nimova_admin";
const HOURS = 12;

/** The admin password you set in Vercel as ADMIN_PASSWORD. Admin stays locked until it is set (12+ characters). */
export function adminPassword() {
  const p = process.env.ADMIN_PASSWORD;
  return p && p.length >= 12 ? p : null;
}

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters).");
  return s;
}

// Changing ADMIN_PASSWORD signs everyone out, because the signature covers a hash of it.
const sign = (exp: string, pw: string) =>
  createHmac("sha256", key()).update(`admin.${exp}.${createHash("sha256").update(pw).digest("hex")}`).digest("base64url");

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function checkPassword(given: string) {
  const pw = adminPassword();
  if (!pw) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(pw).digest();
  return timingSafeEqual(a, b);
}

export function adminCookieValue() {
  const pw = adminPassword();
  if (!pw) throw new Error("ADMIN_PASSWORD is not set.");
  const exp = String(Math.floor(Date.now() / 1000) + HOURS * 3600);
  return `${exp}.${sign(exp, pw)}`;
}

export const adminCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/admin", maxAge: HOURS * 3600,
};

export async function isAdmin() {
  const pw = adminPassword();
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!pw || !raw) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return same(sig, sign(exp, pw));
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
