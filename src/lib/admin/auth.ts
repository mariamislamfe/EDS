import "server-only";
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { one, q } from "@/lib/db";
import { googleConfigured } from "@/lib/google";

/**
 * Dashboard access.
 * - Sign in with Google: only the Google accounts on the team list (Store settings → Team access,
 *   plus any in the ADMIN_EMAILS env variable) get in. Removing an email signs that person out.
 * - The dashboard password (default 123456) is only a bootstrap: it works until Google sign-in is
 *   set up (GOOGLE_CLIENT_ID/SECRET) and at least one team email exists, then it is switched off
 *   and password sessions stop working.
 * - The hash, the team list and the cookie-signing secret live in settings key "private_admin_auth"
 *   ("private_%" keys are never read by the storefront).
 * - Changing the password rotates the secret, which signs out every other device.
 */
export const DEFAULT_PASSWORD = "123456";
const KEY = "private_admin_auth";
const COOKIE = "eds_admin";
const SESSION_DAYS = 30;

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

type AuthRow = { hash: string | null; secret: string; emails?: string[] };

const envEmails = () => (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

async function loadAuth(): Promise<AuthRow> {
  const row = await one<{ value: AuthRow }>(`select value from settings where key = $1`, [KEY]);
  if (row?.value?.secret) return row.value;
  const fresh: AuthRow = { hash: null, secret: randomBytes(32).toString("hex") };
  await q(`insert into settings (key, value) values ($1, $2::jsonb) on conflict (key) do nothing`, [KEY, JSON.stringify(fresh)]);
  return (await one<{ value: AuthRow }>(`select value from settings where key = $1`, [KEY]))!.value;
}

async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await scrypt(pw, salt, 64)).toString("hex")}`;
}

function safeEqual(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

async function checkPassword(pw: string, auth: AuthRow) {
  if (!auth.hash) return safeEqual(Buffer.from(pw), Buffer.from(DEFAULT_PASSWORD));
  const [, saltHex, hashHex] = auth.hash.split("$");
  return safeEqual(await scrypt(pw, Buffer.from(saltHex, "hex"), 64), Buffer.from(hashHex, "hex"));
}

/** Everyone allowed into the dashboard with Google: the env list plus the dashboard's team list. */
function teamEmails(auth: AuthRow) {
  return [...new Set([...envEmails(), ...(auth.emails ?? [])])];
}

/** The password works only until Google sign-in is set up with at least one team member. */
const passwordAllowed = (auth: AuthRow) => !googleConfigured || teamEmails(auth).length === 0;

// cookie: "<exp>.<mac>" for a password session, "<email-b64url>.<exp>.<mac>" for a Google session
const sign = (secret: string, exp: number, email = "") =>
  createHmac("sha256", secret).update(email ? `admin:${email}:${exp}` : `admin:${exp}`).digest("hex");

async function issueCookie(secret: string, email = "") {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const value = email ? `${Buffer.from(email).toString("base64url")}.${exp}.${sign(secret, exp, email)}` : `${exp}.${sign(secret, exp)}`;
  (await cookies()).set(COOKIE, value, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: new Date(exp),
  });
}

export type AdminSession = { via: "google"; email: string } | { via: "password" };

/** The current dashboard session, or null. Cached per request. */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  const [emailB64, expStr, mac] = parts.length === 3 ? parts : ["", ...parts];
  const exp = Number(expStr);
  if (!exp || exp < Date.now() || !mac) return null;
  try {
    const auth = await loadAuth();
    const email = emailB64 ? Buffer.from(emailB64, "base64url").toString() : "";
    if (!safeEqual(Buffer.from(mac, "hex"), Buffer.from(sign(auth.secret, exp, email), "hex"))) return null;
    if (email) return teamEmails(auth).includes(email) ? { via: "google", email } : null;
    return passwordAllowed(auth) ? { via: "password" } : null;
  } catch {
    return null;
  }
});

/** True when the request carries a valid dashboard session. */
export const isAdmin = async () => (await getAdminSession()) !== null;

/** What the sign-in screen should offer. */
export async function adminSignInOptions() {
  const auth = await loadAuth();
  return { google: googleConfigured, password: passwordAllowed(auth), teamSize: teamEmails(auth).length };
}

/** Called after Google confirmed the email. */
export async function signInAdminWithGoogle(email: string): Promise<boolean> {
  const auth = await loadAuth();
  if (!teamEmails(auth).includes(email.toLowerCase())) return false;
  await issueCookie(auth.secret, email.toLowerCase());
  return true;
}

export async function getTeam() {
  await requireStaff();
  const auth = await loadAuth();
  return { fromEnv: envEmails(), emails: auth.emails ?? [], google: googleConfigured };
}

export async function setTeamEmails(emails: string[]) {
  await requireStaff();
  const session = await getAdminSession();
  const clean = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  // never let a Google user remove themselves (they would be locked out mid-session)
  if (session?.via === "google" && !envEmails().includes(session.email) && !clean.includes(session.email)) clean.push(session.email);
  await q(`update settings set value = jsonb_set(value, '{emails}', $2::jsonb), updated_at = now() where key = $1`, [KEY, JSON.stringify(clean)]);
  return clean;
}

/** For pages: send to the dashboard password screen when not signed in. */
export async function requireStaffPage() {
  if (!(await isAdmin())) redirect("/admin/login");
}

/**
 * For server actions. The database trusts the app server, so this check is
 * the authorization boundary: every admin action must call it first.
 */
export async function requireStaff() {
  if (!(await isAdmin())) throw new Error("forbidden");
}
export const requireAdmin = requireStaff;

// ---- brute-force guard (per server instance) ----
const attempts = new Map<string, { n: number; until: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60_000;

async function clientKey() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export async function signInWithPassword(pw: string): Promise<"ok" | "invalid" | "locked"> {
  const ip = await clientKey();
  const a = attempts.get(ip);
  if (a && a.until > Date.now() && a.n >= MAX_ATTEMPTS) return "locked";
  const auth = await loadAuth();
  if (!passwordAllowed(auth)) return "invalid";
  if (!(await checkPassword(pw, auth))) {
    const cur = a && a.until > Date.now() ? a : { n: 0, until: Date.now() + WINDOW_MS };
    attempts.set(ip, { n: cur.n + 1, until: cur.until });
    return "invalid";
  }
  attempts.delete(ip);
  await issueCookie(auth.secret);
  return "ok";
}

export async function signOutAdmin() {
  (await cookies()).delete(COOKIE);
}

export async function changeAdminPassword(current: string, next: string): Promise<"ok" | "wrong_current"> {
  await requireStaff();
  const auth = await loadAuth();
  if (!(await checkPassword(current, auth))) return "wrong_current";
  const fresh: AuthRow = { ...auth, hash: await hashPassword(next), secret: randomBytes(32).toString("hex") };
  await q(`insert into settings (key, value, updated_at) values ($1, $2::jsonb, now())
           on conflict (key) do update set value = excluded.value, updated_at = now()`, [KEY, JSON.stringify(fresh)]);
  const session = await getAdminSession();
  await issueCookie(fresh.secret, session?.via === "google" ? session.email : ""); // keep this device signed in; others are signed out
  return "ok";
}
