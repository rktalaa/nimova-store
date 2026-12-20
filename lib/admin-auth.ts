import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { writeActivity } from "@/db/activity";

export const ADMIN_COOKIE = "nimova_admin";
const HOURS = 12;

export type Role = "owner" | "member" | "manager" | "ops";
export type Admin = { id: number; name: string; email: string; role: Role; areas: string[] };

/** The admin's tabs, in the order they show. Owners see all of them; everyone else sees the ones ticked for them. */
export const TABS = [
  { area: "orders", label: "Orders", href: "/admin/orders" },
  { area: "products", label: "Products", href: "/admin/products" },
  { area: "inventory", label: "Inventory", href: "/admin/inventory" },
  { area: "warehouses", label: "Warehouses", href: "/admin/warehouses" },
  { area: "serviceability", label: "Serviceability", href: "/admin/serviceability" },
  { area: "cms", label: "CMS", href: "/admin/content" },
  { area: "cms", label: "Pages", href: "/admin/pages" }, // Blogs (the journal), policies, store pages and redirects
  { area: "cms", label: "Theme", href: "/admin/theme" }, // colours, fonts, logo, menu, footer and analytics
  { area: "reviews", label: "Reviews", href: "/admin/reviews" },
  { area: "emails", label: "Emails", href: "/admin/emails" },
  { area: "discounts", label: "Discounts & coupons", href: "/admin/discounts" },
  { area: "users", label: "Users", href: "/admin/users" },
  { area: "users", label: "Activity", href: "/admin/activity" }, // owners only: the log of every admin change
] as const;
export type Area = (typeof TABS)[number]["area"];
/** Tabs a non-owner can be given. Users stays with owners. */
export const GRANTABLE = [...new Set(TABS.filter((x) => x.area !== "users").map((x) => x.area as string))];
const PRESET: Record<string, string[]> = {
  manager: GRANTABLE,
  ops: ["orders", "inventory"],
  member: ["orders"],
};
export const areasFor = (role: string, areas: string[] | null | undefined) =>
  role === "owner" ? [...new Set(TABS.map((x) => x.area as string))] : (areas ?? PRESET[role] ?? []).filter((a) => GRANTABLE.includes(a));
export const can = (a: Admin, area: Area) => a.role === "owner" || (area !== "users" && a.areas.includes(area));
/** First tab this person can open, for sending them somewhere useful. */
export const homeFor = (a: Admin) => TABS.find((x) => can(a, x.area))?.href ?? "/admin/login";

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
    await writeActivity({ actorName: "Owner (master key)", area: "sign-in", action: "signed in", summary: "Signed in to the admin with the master key" });
    return `0.${exp}.${sign(0, exp, sha(master))}`;
  }
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.email, email.toLowerCase().trim()));
  if (!u || u.disabled || !u.passwordHash || !checkHash(pw, u.passwordHash)) return null;
  await db().update(t.adminUsers).set({ lastSignInAt: new Date() }).where(eq(t.adminUsers.id, u.id));
  await writeActivity({ actorName: u.name, actorEmail: u.email, area: "sign-in", action: "signed in", summary: "Signed in to the admin" });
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
    return { id: 0, name: "Owner", email: "", role: "owner", areas: areasFor("owner", null) };
  }
  const [u] = await db().select().from(t.adminUsers).where(eq(t.adminUsers.id, uid));
  if (!u || u.disabled || !same(sig, sign(u.id, exp, String(u.sessionVersion)))) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role as Role, areas: areasFor(u.role, u.areas) };
}

export async function isAdmin() {
  return !!(await currentAdmin());
}

/** Sends people who aren't signed in to the sign-in page, and people without access to a tab they can open. */
export async function requireAdmin(area: Area = "orders"): Promise<Admin> {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  if (!can(a, area)) {
    const home = homeFor(a);
    redirect(home === "/admin/login" ? "/admin/login?noaccess=1" : `${home}?denied=1`);
  }
  return a;
}
