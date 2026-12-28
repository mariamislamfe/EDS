import { createHmac, timingSafeEqual } from "node:crypto";

type Json = Record<string, unknown>;
const at = (o: Json, path: string) => path.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Json)[k] : undefined), o);

// the fields Paymob signs, in the order it signs them (docs: HMAC, transaction callback)
const SIGNED = ["amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id", "is_3d_secure", "is_auth", "is_capture",
  "is_refunded", "is_standalone_payment", "is_voided", "order.id", "owner", "pending", "source_data.pan", "source_data.sub_type", "source_data.type", "success"];

export const signTransaction = (obj: Json, secret: string) =>
  createHmac("sha512", secret).update(SIGNED.map((k) => String(at(obj, k) ?? "")).join("")).digest("hex");

export function verifyTransaction(obj: Json, given: string | null, secret: string) {
  if (!secret || !given || !/^[0-9a-f]{128}$/i.test(given)) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signTransaction(obj, secret), "hex"));
}

export type Outcome = { payment: string; ref: string; result: "paid" | "failed" | "refunded" | "pending"; amount: number; currency: string; integration: string };

export function readTransaction(obj: Json): Outcome | null {
  const payment = at(obj, "order.merchant_order_id"), cents = Number(obj.amount_cents);
  if (typeof payment !== "string" || !/^[0-9a-f-]{36}$/i.test(payment) || !Number.isFinite(cents)) return null;
  const yes = (k: string) => obj[k] === true || obj[k] === "true";
  const undone = yes("is_refund") || yes("is_void") || yes("is_refunded") || yes("is_voided");
  return {
    payment, ref: String(obj.id), amount: cents / 100, currency: String(obj.currency ?? ""), integration: String(obj.integration_id ?? ""),
    result: yes("pending") ? "pending" : undone ? (yes("success") ? "refunded" : "pending") : yes("success") ? "paid" : "failed",
  };
}
