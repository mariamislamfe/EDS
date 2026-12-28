import { NextResponse } from "next/server";
import { one } from "@/lib/db";
import { PAYMOB } from "@/lib/paymob";
import { readTransaction, verifyTransaction } from "@/lib/paymob-hmac";

/**
 * Paymob tells us how a payment ended. This signed message is the only thing that marks money as received;
 * the customer's browser coming back proves nothing. Repeated messages change nothing (settle_payment).
 */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 100_000) return NextResponse.json({ ok: false }, { status: 413 });
  let body: { type?: string; obj?: Record<string, unknown> };
  try { body = JSON.parse(text); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (body?.type !== "TRANSACTION" || !body.obj) return NextResponse.json({ ok: true, ignored: true });
  if (!verifyTransaction(body.obj, new URL(req.url).searchParams.get("hmac"), PAYMOB.hmac)) return NextResponse.json({ ok: false }, { status: 401 });

  const t = readTransaction(body.obj);
  if (!t || t.result === "pending") return NextResponse.json({ ok: true, ignored: true });
  if (t.currency !== "EGP") { console.error("[paymob] unexpected currency", t.payment, t.currency); return NextResponse.json({ ok: true, ignored: true }); }
  try {
    const r = await one<{ r: string }>(`select settle_payment($1::uuid, $2, $3, $4) as r`, [t.payment, t.ref, t.result, t.amount]);
    if (r && ["unknown", "amount_mismatch", "partial_refund"].includes(r.r)) console.error("[paymob] needs a look:", r.r, t.payment, t.ref);
    return NextResponse.json({ ok: true, result: r?.r });
  } catch (e) {
    console.error("[paymob] webhook", e); // a 500 makes Paymob send it again
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
