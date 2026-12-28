"use server";
import { z } from "zod";
import { one, q, tx } from "@/lib/db";
import { createCheckout, paymobReady } from "@/lib/paymob";

type PayOrder = {
  id: string; order_number: string; status: string; payment_method: string; total: number; paid_total: number; deposit_required: number;
  customer_name: string; phone: string; email: string | null; city: string; address: string;
};

/**
 * Opens a payment for an order and returns Paymob's page for it. The amount is worked out here, from the order:
 * "due" = what must be paid before we confirm (the deposit, or everything when paying online in full), "rest" = all that remains.
 */
export async function startPayment(input: unknown): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const p = z.object({ id: z.string().uuid(), token: z.string().uuid(), what: z.enum(["due", "rest"]) }).safeParse(input);
  if (!p.success) return { ok: false, error: "This order link is not valid." };
  if (!paymobReady) return { ok: false, error: "Online payment isn't available right now. Your order is saved — we'll call you to arrange the payment." };
  try {
    const started = await tx(async (c) => {
      const o = (await c.query<PayOrder>(`select * from orders where id = $1 and access_token = $2 for update`, [p.data.id, p.data.token])).rows[0];
      if (!o || ["cancelled", "refunded"].includes(o.status)) return null;
      const rest = o.total - o.paid_total, due = Math.max(0, o.deposit_required - o.paid_total);
      const amount = p.data.what === "due" && due > 0 ? due : rest;
      if (amount <= 0) return { paid: true as const };
      const kind = amount < rest ? "deposit" : o.paid_total > 0 ? "balance" : "full";
      const recent = (await c.query<{ n: number }>(`select count(*) as n from order_payments where order_id = $1 and created_at > now() - interval '1 hour'`, [o.id])).rows[0].n;
      // a double click, or coming straight back, continues the same payment instead of opening a second one
      const open = (await c.query<{ checkout_url: string }>(
        `select checkout_url from order_payments where order_id = $1 and provider = 'paymob' and status = 'pending' and amount = $2 and checkout_url is not null
            and created_at > now() - interval '20 minutes' order by created_at desc limit 1`, [o.id, amount])).rows[0];
      if (open) return { url: open.checkout_url };
      if (recent >= 10) return { busy: true as const };
      const pay = (await c.query<{ id: string }>(`insert into order_payments (order_id, provider, kind, amount) values ($1, 'paymob', $2, $3) returning id`, [o.id, kind, amount])).rows[0];
      const url = await createCheckout({
        paymentId: pay.id, amount, label: `${kind === "deposit" ? "Deposit for order" : "Order"} ${o.order_number}`,
        name: o.customer_name, phone: o.phone, email: o.email, city: o.city, address: o.address,
      });
      await c.query(`update order_payments set checkout_url = $2 where id = $1`, [pay.id, url]);
      return { url };
    });
    if (!started) return { ok: false, error: "This order can no longer be paid. Please contact us." };
    if ("paid" in started) return { ok: false, error: "This order is already paid." };
    if ("busy" in started) return { ok: false, error: "Too many payment attempts. Please try again in an hour, or contact us." };
    return { ok: true, url: started.url };
  } catch (e) {
    console.error("[startPayment]", e);
    return { ok: false, error: "The payment page didn't open. Your order is saved — try again in a moment." };
  }
}

/** The newest online payment of an order, for the "we're checking" message after coming back from Paymob. */
export async function paymentState(id: string, token: string): Promise<string | null> {
  if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(token).success) return null;
  const owns = await one(`select 1 from orders where id = $1 and access_token = $2`, [id, token]);
  if (!owns) return null;
  return (await q<{ status: string }>(`select status from order_payments where order_id = $1 and provider = 'paymob' order by coalesce(settled_at, created_at) desc limit 1`, [id]))[0]?.status ?? null;
}
