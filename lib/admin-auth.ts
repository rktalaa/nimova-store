import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";

export const ADMIN_COOKIE = "nimova_admin";
const HOURS = 12;

export type Role = "owner" | "manager" | "ops";
export type Admin = { id: number; name: string; email: string; role: Role };
export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner: everything, including the team",
  manager: "Manager: orders, products, home page, countries",
  ops: "Operations: orders only",
};
/** Which part of the admin each role can open. */
const AREAS: Record<string, Role[]> = { orders: ["owner", "manager", "ops"], catalog: ["owner", "manager"], team: ["owner"] };
export const can = (a: Admin, area: string) => (AREAS[area] ?? ["owner"]).includes(a.role);

/** ADMIN_PASSWORD is the owner's master key: it signs in as owner with no email, so the first person can set up the team. */
export function adminPassword() {
  const p = process.env.ADMIN_PASSWORD;
  return p && p.length >= 12 ? p : null;
}

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters).");
  return s;
}
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const sign = (uid: number, exp: string, ver: string) => createHmac("sha256", key()).update(`admin.${uid}.${exp}.${ver}`).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${scryptSync(pw, salt, 32).toString("base64url")}`;
}
function checkHash(pw: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  return same(scryptSync(pw, Buffer.from(salt, "base64url"), 32).toString("base64url"), hash);
}
export const newToken = () => randomBytes(24).toString("base64url");
export const tokenHash = (tok: string) => sha(`setup.${tok}.${key()}`);

/** Checks a sign-in. Empty email plus the master key signs in as owner. Returns the cookie value, or null. */
export async function signIn(email: string, pw: string): Promise<string | null> {
  const exp = String(Math.floor(Date.now() / 1000) + HOURS * 3600);
  const master = adminPassword();
  if (!email) {
    if (!master || !same(sha(pw), sha(master))) return null;
    return `0.${exp}.${sign(0, exp, sha(master))}`;
  }
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.email, email.toLowerCase().trim()));
  if (!u || u.disabled || !u.passwordHash || !checkHash(pw, u.passwordHash)) return null;
  await db().update(t.adminUsers).set({ lastSignInAt: new Date() }).where(eq(t.adminUsers.id, u.id));
  return `${u.id}.${exp}.${sign(u.id, exp, String(u.sessionVersion))}`;
}

export const adminCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/admin", maxAge: HOURS * 3600,
};

export async function currentAdmin(): Promise<Admin | null> {
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!raw) return null;
  const [uidS, exp, sig] = raw.split(".");
  const uid = Number(uidS);
  if (!exp || !sig || !Number.isInteger(uid) || Number(exp) < Date.now() / 1000) return null;
  if (uid === 0) {
    const master = adminPassword();
    if (!master || !same(sig, sign(0, exp, sha(master)))) return null;
    return { id: 0, name: "Owner", email: "", role: "owner" };
  }
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.id, uid));
  if (!u || u.disabled || !same(sig, sign(u.id, exp, String(u.sessionVersion)))) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role as Role };
}

export async function isAdmin() {
  return !!(await currentAdmin());
}

/** Sends people who aren't signed in to the sign-in page, and people without access back to orders. */
export async function requireAdmin(area: string = "orders"): Promise<Admin> {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  if (!can(a, area)) redirect("/admin/orders?denied=1");
  return a;
}
