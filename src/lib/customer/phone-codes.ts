import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { one, tx } from "@/lib/db";
import { codeSender } from "@/lib/whatsapp";
import { clientKey, getSecret, phoneKey } from "./auth";

const MINUTES = 10, TRIES = 5, COOLDOWN = 60, PER_PHONE = 5, PER_IP = 15; // the last two: per hour

const hash = async (key: string, code: string) => createHmac("sha256", await getSecret()).update(`code:${key}:${code}`).digest("hex");

/** Sends a new code to a normalised number; the previous one stops working. */
export async function sendCode(phone: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!codeSender) return { ok: false, error: "WhatsApp codes aren't available right now." };
  const key = phoneKey(phone), ip = await clientKey(), code = String(randomInt(0, 1_000_000)).padStart(6, "0"), code_hash = await hash(key, code);
  const made = await tx(async (c) => {
    // two requests for the same number (or address) at once are counted one after the other
    await c.query(`select pg_advisory_xact_lock(hashtext($1)), pg_advisory_xact_lock(hashtext($2))`, [`code-ip:${ip}`, `code:${key}`]);
    const n = (await c.query<{ last: number | null; phone: number; ip: number }>(
      `select extract(epoch from now() - max(created_at) filter (where phone_key = $1))::float8 as last,
              count(*) filter (where phone_key = $1) as phone, count(*) filter (where ip = $2) as ip
         from phone_codes where created_at > now() - interval '1 hour' and (phone_key = $1 or ip = $2)`, [key, ip])).rows[0];
    if (n.last != null && n.last < COOLDOWN) return { error: `Please wait ${Math.ceil(COOLDOWN - n.last)} seconds before asking for another code.` };
    if (n.phone >= PER_PHONE || n.ip >= PER_IP) return { error: "Too many codes were requested. Try again in an hour." };
    await c.query(`update phone_codes set used_at = now() where phone_key = $1 and used_at is null`, [key]);
    return (await c.query<{ id: string }>(`insert into phone_codes (phone_key, code_hash, ip, expires_at) values ($1, $2, $3, now() + make_interval(mins => $4)) returning id`,
      [key, code_hash, ip, MINUTES])).rows[0];
  });
  if ("error" in made) return { ok: false, error: made.error };
  try {
    await codeSender.send(phone, code);
    return { ok: true };
  } catch (e) {
    console.error("[whatsapp]", e);
    await one(`update phone_codes set used_at = now() where id = $1`, [made.id]);
    return { ok: false, error: "The WhatsApp message couldn't be sent. Check the number and try again in a minute." };
  }
}

/** True once for the right code. Every try is counted before comparing, so guessing in parallel doesn't help. */
export async function redeemCode(phone: string, code: string): Promise<"ok" | "wrong" | "expired"> {
  const key = phoneKey(phone);
  const row = await one<{ id: string; code_hash: string }>(
    `update phone_codes set attempts = attempts + 1
      where id = (select id from phone_codes where phone_key = $1 and used_at is null order by created_at desc limit 1)
        and used_at is null and expires_at > now() and attempts < $2 returning id, code_hash`, [key, TRIES]);
  if (!row) return "expired";
  if (!timingSafeEqual(Buffer.from(row.code_hash, "hex"), Buffer.from(await hash(key, code), "hex"))) return "wrong";
  return (await one(`update phone_codes set used_at = now() where id = $1 and used_at is null returning id`, [row.id])) ? "ok" : "expired";
}
