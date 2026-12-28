export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"] as const;
export const PAYMENT_STATUSES = ["unpaid", "pending_verification", "partially_paid", "paid", "refunded"] as const;

export function statusTone(s: string): "neutral" | "ok" | "warn" | "danger" | "info" {
  if (s === "pending" || s === "partially_paid") return "warn";
  if (s === "delivered" || s === "paid") return "ok";
  if (s === "cancelled" || s === "refunded" || s === "failed") return "danger";
  if (s === "unpaid") return "neutral";
  return "info";
}
