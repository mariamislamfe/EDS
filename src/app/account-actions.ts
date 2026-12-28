"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { one, q } from "@/lib/db";
import {
  clearFailures, endSession, getCustomer, hashPassword, isLocked, phoneKey, recordFailure, startSession, verifyPassword,
} from "@/lib/customer/auth";
import { redeemCode, sendCode } from "@/lib/customer/phone-codes";
import { normalizePhone } from "@/lib/customer/phone";

export type AccountResult = { ok: true } | { ok: false; error: string };

const phone = z.string().trim().regex(/^\+?[0-9 ]{8,16}$/, "Enter a valid mobile number");
const code = z.string().trim().regex(/^\d{6}$/);
const password = z.string().min(6, "Password must be at least 6 characters").max(100);

export async function loginCustomer(input: unknown): Promise<AccountResult> {
  const p = z.object({ phone, password: z.string().min(1).max(100) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Enter your mobile number and password." };
  if (await isLocked()) return { ok: false, error: "Too many attempts. Try again in 15 minutes." };
  const row = await one<{ id: string; password_hash: string | null; session_version: number }>(
    `select id, password_hash, session_version from customers where phone_key = $1`, [phoneKey(p.data.phone)]);
  if (!row?.password_hash || !(await verifyPassword(p.data.password, row.password_hash))) {
    await recordFailure();
    return { ok: false, error: "Wrong mobile number or password." };
  }
  await clearFailures();
  await startSession(row.id, row.session_version);
  return { ok: true };
}

const BAD_PHONE = "Enter an Egyptian mobile number, like 01012345678.";
const CODE_ERRORS = { wrong: "That code isn't right. Check the WhatsApp message and try again.", expired: "That code has expired or was tried too many times. Ask for a new one." };

/** Sends a WhatsApp code: to open an account with this number, or (signed in) to confirm it on the account. */
export async function requestPhoneCode(input: unknown): Promise<AccountResult> {
  const p = z.object({ phone: z.string().max(30) }).safeParse(input);
  const number = p.success ? normalizePhone(p.data.phone) : null;
  if (!number) return { ok: false, error: BAD_PHONE };
  const me = await getCustomer();
  const owner = await one<{ id: string }>(`select id from customers where phone_key = $1`, [phoneKey(number)]);
  if (owner && owner.id !== me?.id) return { ok: false, error: me ? "This number belongs to another account." : "This number already has an account. Sign in with it instead." };
  return sendCode(number);
}

export async function signUpWithPhone(input: unknown): Promise<AccountResult> {
  const p = z.object({ name: z.string().trim().min(2, "Write your name").max(120), phone: z.string().max(30), password: z.string().min(8, "Use at least 8 characters for the password").max(100), code }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].path[0] === "code" ? "Enter the 6 digits from WhatsApp." : p.error.issues[0].message };
  const number = normalizePhone(p.data.phone);
  if (!number) return { ok: false, error: BAD_PHONE };
  const used = await redeemCode(number, p.data.code);
  if (used !== "ok") return { ok: false, error: CODE_ERRORS[used] };
  const row = await one<{ id: string; session_version: number }>(
    `insert into customers (name, phone, phone_key, password_hash, phone_verified_at) values ($1, $2, $3, $4, now())
     on conflict (phone_key) do nothing returning id, session_version`, [p.data.name, number, phoneKey(number), await hashPassword(p.data.password)]);
  if (!row) return { ok: false, error: "This number already has an account. Sign in with it instead." };
  await startSession(row.id, row.session_version);
  return { ok: true };
}

/** An account made before codes existed (or with Google) confirms its number. */
export async function verifyMyPhone(input: unknown): Promise<AccountResult> {
  const me = await getCustomer();
  if (!me) return { ok: false, error: "Please sign in again." };
  const p = z.object({ phone: z.string().max(30), code }).safeParse(input);
  const number = p.success ? normalizePhone(p.data.phone) : null;
  if (!p.success || !number) return { ok: false, error: "Enter your number and the 6 digits from WhatsApp." };
  const used = await redeemCode(number, p.data.code);
  if (used !== "ok") return { ok: false, error: CODE_ERRORS[used] };
  try {
    await q(`update customers set phone = $2, phone_key = $3, phone_verified_at = now() where id = $1`, [me.id, number, phoneKey(number)]);
    return { ok: true };
  } catch {
    return { ok: false, error: "This number belongs to another account." };
  }
}

export async function logoutCustomer() {
  await endSession();
  redirect("/account");
}

export async function updateCustomerProfile(input: unknown): Promise<AccountResult> {
  const me = await getCustomer();
  if (!me) return { ok: false, error: "Please sign in again." };
  const p = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.union([z.literal(""), z.string().trim().email().max(160)]),
    governorate_id: z.string().uuid().or(z.literal("")),
    city: z.string().trim().max(120),
    address: z.string().trim().max(500),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: "Check the highlighted details." };
  const d = p.data;
  await q(`update customers set name = $2, email = nullif($3, ''), governorate_id = nullif($4, '')::uuid, city = nullif($5, ''), address = nullif($6, '') where id = $1`,
    [me.id, d.name, d.email, d.governorate_id, d.city, d.address]);
  return { ok: true };
}

export async function changeCustomerPassword(input: unknown): Promise<AccountResult> {
  const me = await getCustomer();
  if (!me) return { ok: false, error: "Please sign in again." };
  const p = z.object({ current: z.string().min(1), next: password }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const row = await one<{ password_hash: string | null }>(`select password_hash from customers where id = $1`, [me.id]);
  if (!row?.password_hash || !(await verifyPassword(p.data.current, row.password_hash))) return { ok: false, error: "Your current password is wrong." };
  const upd = await one<{ session_version: number }>(
    `update customers set password_hash = $2, session_version = session_version + 1 where id = $1 returning session_version`,
    [me.id, await hashPassword(p.data.next)]);
  await startSession(me.id, upd!.session_version); // other devices are signed out
  return { ok: true };
}
