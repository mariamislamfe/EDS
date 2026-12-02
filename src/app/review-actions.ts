"use server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { one } from "@/lib/db";

const reviewSchema = z.object({
  orderId: z.string().uuid(),
  token: z.string().uuid(),
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(600).optional().default(""),
});

/** "Ahmed Mohamed Ali" → "Ahmed M." (the name shown under a review). */
const shortName = (full: string) => {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Customer";
  return (parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0]).slice(0, 60);
};

/**
 * A customer rates a product from their order page. The order's secret token proves
 * it's theirs; the order must be delivered and contain the product; one review per
 * product per order (the database enforces it, so a double click saves one).
 */
export async function submitReview(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const p = reviewSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Choose 1 to 5 stars (and keep the comment under 600 characters)." };
  const { orderId, token, productId, rating, body } = p.data;
  const order = await one<{ customer_name: string; status: string; has_item: boolean }>(
    `select o.customer_name, o.status::text as status,
            exists (select 1 from order_items i where i.order_id = o.id and i.product_id = $3) as has_item
       from orders o where o.id = $1 and o.access_token = $2`, [orderId, token, productId]);
  if (!order || !order.has_item) return { ok: false, error: "This product isn't in this order." };
  if (order.status !== "delivered") return { ok: false, error: "You can rate products once the order is delivered." };
  const saved = await one<{ id: string }>(
    `insert into product_reviews (order_id, product_id, rating, body, author_name)
     values ($1, $2, $3, nullif($4, ''), $5) on conflict (order_id, product_id) do nothing returning id`,
    [orderId, productId, rating, body, shortName(order.customer_name)]);
  if (!saved) return { ok: false, error: "You already rated this product." };
  revalidateTag("catalog", "max");
  return { ok: true };
}
