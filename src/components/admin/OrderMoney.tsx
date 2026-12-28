"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { recordPayment, saveOrderShipping, undoPayment } from "@/lib/admin/shipping-actions";
import type { ActionResult } from "@/lib/admin/actions";
import { formatPrice } from "@/lib/i18n";
import { Badge, Card, Field, useToast } from "./ui";
import { statusTone } from "./status";

export type PaymentRow = { id: string; provider: string; kind: string; amount: number; status: string; provider_ref: string | null; note: string | null; created_by: string | null; created_at: string };
const egp = (n: number) => formatPrice(n, "en");

function useRun() {
  const router = useRouter(), toast = useToast();
  const [pending, start] = useTransition();
  return { pending, run: (fn: () => Promise<ActionResult>, done: string, then?: () => void) => start(async () => {
    const r = await fn();
    if (r.ok) { toast(done); then?.(); router.refresh(); } else toast(r.error, "error");
  }) };
}

export function OrderPayments({ orderId, total, paid, deposit, payments }: { orderId: string; total: number; paid: number; deposit: number; payments: PaymentRow[] }) {
  const rest = Math.max(0, total - paid), due = Math.max(0, deposit - paid);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const { pending, run } = useRun();
  return (
    <Card title="Payment">
      <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
        <dt className="text-muted">Total</dt><dd className="text-right tabular-nums">{egp(total)}</dd>
        <dt className="text-muted">Paid</dt><dd className="text-right tabular-nums text-success">{egp(paid)}</dd>
        <dt className="font-medium">Remaining</dt><dd className="text-right font-semibold tabular-nums text-navy">{egp(rest)}</dd>
      </dl>
      {due > 0 && <p className="mt-3 rounded-xl bg-warn/10 p-3 text-sm text-warn">Waiting for {egp(due)} before this order can be confirmed or shipped.</p>}
      {payments.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 py-2.5">
              <span className="font-medium tabular-nums">{egp(p.amount)}</span><Badge tone={statusTone(p.status)}>{p.status}</Badge>
              <span className="text-xs text-muted">{p.provider === "paymob" ? "Paymob" : "Recorded by staff"} · {new Date(p.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{p.provider_ref && ` · ${p.provider_ref}`}</span>
              {p.provider === "manual" && p.status === "paid" && <button type="button" disabled={pending} className="ms-auto min-h-11 text-xs text-danger hover:underline"
                onClick={() => confirm(`Undo this ${egp(p.amount)} payment?`) && run(() => undoPayment(p.id), "Payment undone")}>Undo</button>}
              {p.note && <span className="w-full text-xs text-muted" dir="auto">{p.note}</span>}
            </li>
          ))}
        </ul>
      )}
      {rest > 0 && (
        <form className="mt-4 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(() => recordPayment({ order: orderId, amount: Number(amount), note }), "Payment recorded", () => { setAmount(""); setNote(""); }); }}>
          <Field label="Record money you received" help="Bank or InstaPay transfer, or cash. Online payments are added here by themselves."><input className="field" type="number" min="0.01" step="0.01" max={rest} required placeholder={String(due || rest)} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <input className="field" maxLength={300} placeholder="Note, e.g. InstaPay reference" aria-label="Payment note" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-primary btn-sm w-fit" disabled={pending}>Record payment</button>
        </form>
      )}
    </Card>
  );
}

export function OrderShipping({ orderId, carriers, value }: {
  orderId: string; carriers: { id: string; name_en: string }[];
  value: { carrier: string | null; carrierName: string | null; tracking: string | null; shipment: string | null; fee: number; pending: boolean };
}) {
  const [v, setV] = useState({ carrier: value.carrier ?? "", tracking: value.tracking ?? "", shipment: value.shipment ?? "", fee: value.pending ? "" : String(value.fee) });
  const { pending, run } = useRun();
  return (
    <Card title="Shipping">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(() => saveOrderShipping({ order: orderId, carrier: v.carrier || null, tracking: v.tracking, shipment: v.shipment, fee: v.fee === "" ? null : Number(v.fee) }), "Shipping saved"); }}>
        <Field label="Shipping company">
          <select className="field" value={v.carrier} onChange={(e) => setV({ ...v, carrier: e.target.value })}>
            <option value="">{value.carrierName && !value.carrier ? `${value.carrierName} (deleted)` : "Not chosen"}</option>
            {carriers.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
          </select>
        </Field>
        <Field label="Tracking number" help="The customer sees it on the order page."><input className="field" dir="ltr" maxLength={120} value={v.tracking} onChange={(e) => setV({ ...v, tracking: e.target.value })} /></Field>
        <Field label="Shipment status" help="e.g. Picked up, On the way, Out for delivery"><input className="field" maxLength={120} value={v.shipment} onChange={(e) => setV({ ...v, shipment: e.target.value })} /></Field>
        <Field label="Shipping price (EGP)" help={value.pending ? "Not agreed yet. Once you write it, it is added to the order's total." : "Changing it changes the order's total."}><input className="field" type="number" min={0} step="0.01" value={v.fee} onChange={(e) => setV({ ...v, fee: e.target.value })} /></Field>
        <button className="btn btn-primary btn-sm w-fit" disabled={pending}>Save shipping</button>
      </form>
    </Card>
  );
}
