"use server";
import { z } from "zod";
import { dbErrorMessage, one, q, tx } from "@/lib/db";
import { getAdminSession, requireAdmin, requireStaff } from "./auth";
import { refreshStorefront, type ActionResult } from "./actions";

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const webUrl = z.string().trim().max(500).regex(/^https?:\/\/\S+$/, "Links start with https://").nullish().or(z.literal("")).transform((v) => v || null);
const fee = z.number().min(0, "The price can't be negative").max(100000).nullable();

const ERRORS: Record<string, string> = {
  deposit_unpaid: "The deposit isn't paid yet, so this order can't be confirmed or shipped. Record the payment first.",
  bad_amount: "The amount must be more than 0 and not more than what is left to pay.",
};
const fail = (e: unknown): ActionResult => {
  const m = String((e as Error)?.message ?? "");
  const known = Object.keys(ERRORS).find((k) => m.includes(k));
  return { ok: false, error: known ? ERRORS[known] : dbErrorMessage(e) };
};

const carrierSchema = z.object({
  id: uuid.nullable(), name_en: z.string().trim().min(1, "Write the company's name").max(80), name_ar: text(80), logo_url: webUrl,
  delivery_time_en: text(80), tracking_url: webUrl, notes: text(500), is_active: z.boolean(), sort_order: z.number().int().min(0).max(999),
  rates: z.array(z.object({ governorate_id: uuid, fee, delivery_time_en: text(80) })).max(60),
});

export async function saveCarrier(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const p = carrierSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  try {
    await tx(async (c) => {
      const v = [d.name_en, d.name_ar, d.logo_url, d.delivery_time_en, d.tracking_url, d.notes, d.is_active, d.sort_order];
      const row = (d.id
        ? await c.query<{ id: string }>(`update carriers set name_en=$1, name_ar=$2, logo_url=$3, delivery_time_en=$4, tracking_url=$5, notes=$6, is_active=$7, sort_order=$8 where id=$9 returning id`, [...v, d.id])
        : await c.query<{ id: string }>(`insert into carriers (name_en, name_ar, logo_url, delivery_time_en, tracking_url, notes, is_active, sort_order) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`, v)).rows[0];
      if (!row) throw new Error("This company was deleted meanwhile.");
      await c.query(`delete from carrier_rates where carrier_id = $1`, [row.id]);
      await c.query(`insert into carrier_rates (carrier_id, governorate_id, fee, delivery_time_en)
                     select $1, r.governorate_id, r.fee, r.delivery_time_en from jsonb_to_recordset($2::jsonb) as r(governorate_id uuid, fee numeric, delivery_time_en text)`, [row.id, JSON.stringify(d.rates)]);
    });
  } catch (e) { return fail(e); }
  await refreshStorefront();
  return { ok: true };
}

export async function deleteCarrier(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown company" };
  try { await q(`delete from carriers where id = $1`, [id]); } catch (e) { return fail(e); }
  return { ok: true };
}

export async function saveOrderShipping(input: unknown): Promise<ActionResult> {
  await requireStaff();
  const p = z.object({ order: uuid, carrier: uuid.nullable(), tracking: text(120), shipment: text(120), fee }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  try {
    await q(`select set_order_shipping($1, $2, $3, $4, $5)`, [p.data.order, p.data.carrier, p.data.tracking, p.data.shipment, p.data.fee]);
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function recordPayment(input: unknown): Promise<ActionResult> {
  await requireStaff();
  const p = z.object({ order: uuid, amount: z.number().positive("Write the amount received"), note: z.string().trim().max(300) }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const session = await getAdminSession();
  try {
    await q(`select record_manual_payment($1, $2, $3, $4)`, [p.data.order, p.data.amount, p.data.note, session?.via === "google" ? session.email : "dashboard"]);
    return { ok: true };
  } catch (e) { return fail(e); }
}

/** Undo a payment that staff typed by mistake. Paymob's own payments can't be edited here. */
export async function undoPayment(id: string): Promise<ActionResult> {
  await requireStaff();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Unknown payment" };
  try {
    const r = await one<{ order_id: string }>(`update order_payments set status = 'failed', note = concat_ws(' · ', note, 'Undone by staff') where id = $1 and provider = 'manual' and status = 'paid' returning order_id`, [id]);
    if (!r) return { ok: false, error: "This payment can't be undone here." };
    await q(`select sync_order_payment($1)`, [r.order_id]);
    return { ok: true };
  } catch (e) { return fail(e); }
}
