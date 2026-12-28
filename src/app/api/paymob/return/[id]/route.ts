import { NextResponse } from "next/server";
import { one } from "@/lib/db";

/** Paymob sends the browser back here; we only show the order. Whether it was paid comes from the webhook. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = /^[0-9a-f-]{36}$/i.test(id)
    ? await one<{ id: string; access_token: string }>(`select o.id, o.access_token from order_payments p join orders o on o.id = p.order_id where p.id = $1`, [id]).catch(() => null) : null;
  return NextResponse.redirect(new URL(o ? `/order/${o.id}?token=${o.access_token}&payment=return` : "/track", req.url), 303);
}
