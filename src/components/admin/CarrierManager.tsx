"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCarrier, saveCarrier } from "@/lib/admin/shipping-actions";
import { Badge, Card, Field, ImageInput, Toggle, useToast } from "./ui";

export type CarrierRow = {
  id: string | null; name_en: string; name_ar: string | null; logo_url: string | null; integration: string; delivery_time_en: string | null; tracking_url: string | null;
  notes: string | null; is_active: boolean; sort_order: number; rates: { governorate_id: string; fee: number | null; delivery_time_en: string | null }[];
};
type Gov = { id: string; name_en: string };
const EMPTY: CarrierRow = { id: null, name_en: "", name_ar: "", logo_url: null, integration: "manual", delivery_time_en: "", tracking_url: "", notes: "", is_active: false, sort_order: 0, rates: [] };

export function CarrierManager({ carriers, governorates }: { carriers: CarrierRow[]; governorates: Gov[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      {carriers.map((c) => <CarrierCard key={c.id} value={c} governorates={governorates} />)}
      {adding ? <CarrierCard value={{ ...EMPTY, sort_order: carriers.length }} governorates={governorates} onDone={() => setAdding(false)} />
        : <button type="button" className="btn btn-primary w-fit" onClick={() => setAdding(true)}>+ Add a shipping company</button>}
    </div>
  );
}

function CarrierCard({ value, governorates, onDone }: { value: CarrierRow; governorates: Gov[]; onDone?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState(value);
  const [rates, setRates] = useState<Record<string, { on: boolean; fee: string; time: string }>>(() => Object.fromEntries(governorates.map((g) => {
    const r = value.rates.find((x) => x.governorate_id === g.id);
    return [g.id, { on: !!r, fee: r?.fee == null ? "" : String(r.fee), time: r?.delivery_time_en ?? "" }];
  })));
  const [all, setAll] = useState("");
  const [pending, start] = useTransition();
  const on = Object.values(rates).filter((r) => r.on), unpriced = on.filter((r) => r.fee === "").length;
  const rate = (id: string, patch: Partial<{ on: boolean; fee: string; time: string }>) => setRates((s) => ({ ...s, [id]: { ...s[id], ...patch } }));
  const text = (k: "name_en" | "name_ar" | "delivery_time_en" | "tracking_url", label: string, help?: string) => (
    <Field label={label} help={help}><input className="field" dir={k === "name_ar" ? "rtl" : undefined} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>
  );
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveCarrier({ ...v, rates: governorates.filter((g) => rates[g.id].on).map((g) => ({ governorate_id: g.id, fee: rates[g.id].fee === "" ? null : Number(rates[g.id].fee), delivery_time_en: rates[g.id].time })) });
      if (r.ok) { toast("Shipping company saved"); onDone?.(); router.refresh(); } else toast(r.error, "error");
    });
  };
  return (
    <Card title={value.name_en || "New shipping company"} actions={<Badge tone={value.is_active ? "ok" : "neutral"}>{value.is_active ? "On" : "Off"}</Badge>}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>
        <div className="sm:col-span-2"><Toggle checked={v.is_active} onChange={(x) => setV({ ...v, is_active: x })} label="Offer this company at checkout" help="It is offered only in the governorates ticked below." /></div>
        {text("name_en", "Name (English)")}{text("name_ar", "Name (Arabic)")}
        {text("delivery_time_en", "Usual delivery time", "e.g. 2–4 working days")}
        {text("tracking_url", "Tracking page link", "Put {number} where the tracking number goes. Optional.")}
        <Field label="Logo"><ImageInput value={v.logo_url} onChange={(x) => setV({ ...v, logo_url: x })} folder="content" /></Field>
        <Field label="Private notes" help="Contact person, account number… Customers never see this."><textarea className="field min-h-20" value={v.notes ?? ""} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
        {v.integration === "aramex" && <p className="rounded-xl bg-mist p-3 text-sm text-navy sm:col-span-2">Aramex is handled by hand for now (choose it on the order and type the tracking number). It can be connected directly once the Aramex account details arrive.</p>}
        <details className="rounded-xl border border-line p-4 sm:col-span-2" open={!value.id}>
          <summary className="min-h-11 cursor-pointer content-center font-medium text-navy">Governorates and prices <span className="font-normal text-muted">({on.length} covered{unpriced ? `, ${unpriced} without a price` : ""})</span></summary>
          <p className="mb-3 text-sm text-muted">An empty price shows “Confirmed by phone” at checkout.</p>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRates((s) => Object.fromEntries(Object.entries(s).map(([k, r]) => [k, { ...r, on: true }])))}>Tick all</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRates((s) => Object.fromEntries(Object.entries(s).map(([k, r]) => [k, { ...r, on: false }])))}>Untick all</button>
            <input className="field !w-32" type="number" min={0} placeholder="Price" aria-label="One price for all ticked governorates" value={all} onChange={(e) => setAll(e.target.value)} />
            <button type="button" className="btn btn-ghost btn-sm" disabled={all === ""} onClick={() => setRates((s) => Object.fromEntries(Object.entries(s).map(([k, r]) => [k, r.on ? { ...r, fee: all } : r])))}>Use for all ticked</button>
          </div>
          <ul className="divide-y divide-line">
            {governorates.map((g) => (
              <li key={g.id} className="grid grid-cols-[1fr_6.5rem] items-center gap-2 py-2 sm:grid-cols-[1fr_8rem_12rem]">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-navy" checked={rates[g.id].on} onChange={(e) => rate(g.id, { on: e.target.checked })} />{g.name_en}</label>
                {rates[g.id].on && <>
                  <input className="field" type="number" min={0} step="0.01" placeholder="EGP" aria-label={`Price for ${g.name_en}`} value={rates[g.id].fee} onChange={(e) => rate(g.id, { fee: e.target.value })} />
                  <input className="field col-span-2 sm:col-span-1" placeholder="Delivery time" aria-label={`Delivery time for ${g.name_en}`} value={rates[g.id].time} onChange={(e) => rate(g.id, { time: e.target.value })} />
                </>}
              </li>
            ))}
          </ul>
        </details>
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          {value.id ? <button type="button" className="btn btn-ghost btn-sm text-danger" disabled={pending} onClick={() => {
            if (!confirm(`Delete ${value.name_en}? Orders already sent with it keep its name.`)) return;
            start(async () => { const r = await deleteCarrier(value.id!); if (r.ok) { toast("Deleted"); router.refresh(); } else toast(r.error, "error"); });
          }}>Delete</button> : <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>Cancel</button>}
        </div>
      </form>
    </Card>
  );
}
