"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, X } from "lucide-react";
import { deleteAlias, dismissMiss, saveSynonym, testPhrase } from "@/lib/admin/list-helper-actions";
import type { ListItem } from "@/lib/list-check";
import { Badge, Card, ConfirmButton, ProductPicker, useToast } from "./ui";

type Kind = "word" | "product" | "category";
type Miss = { term: string; sample: string; hits: number; lastSeen: string; kind: string };
export type SynonymRow = { id: string; alias: string; term: string; kind: Kind; target: string | null };
type Draft = { id?: string | null; alias: string; kind: Kind; term: string; target: string | null; targetName: string; miss?: string | null };
const EMPTY: Draft = { alias: "", kind: "word", term: "", target: null, targetName: "" };

const WHY: Record<string, { label: string; tone: "danger" | "warn" | "info" }> = {
  none: { label: "Nothing found", tone: "danger" }, weak: { label: "Only a weak match", tone: "warn" }, size: { label: "Size not available", tone: "info" },
};

export function ListHelperManager({ misses, synonyms, categories }: { misses: Miss[]; synonyms: SynonymRow[]; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null); // a synonym's id or a logged line's term
  const [filter, setFilter] = useState("");
  const [added, setAdded] = useState(0);
  const [phrase, setPhrase] = useState("");
  const [tested, setTested] = useState<{ phrase: string; items: ListItem[] } | null>(null);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string, then?: () => void) => start(async () => {
    const r = await fn();
    if (r.ok) { toast(done); then?.(); router.refresh(); } else toast(r.error ?? "Something went wrong", "error");
  });
  const save = (d: Draft, then?: () => void) => act(() => saveSynonym(d), `Saved — “${d.alias}” works from the next list on`, () => { setEditing(null); then?.(); });
  const test = () => start(async () => {
    const r = await testPhrase(phrase);
    if (r.ok) setTested({ phrase, items: r.items }); else toast(r.error, "error");
  });
  const form = (key: string | number, draft: Draft, cancel?: () => void, then?: () => void) =>
    <SynonymForm key={key} initial={draft} categories={categories} pending={pending} onSave={(d) => save(d, then)} onCancel={cancel} />;

  const shown = synonyms.filter((a) => !filter || `${a.alias} ${a.term}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="flex flex-col gap-6">
      <Card title="How a typed line becomes a product">
        <ol className="list-decimal space-y-1 ps-5 text-sm leading-relaxed text-muted">
          <li>The line is split into <strong className="text-ink">quantity</strong> (x2, عدد 2), <strong className="text-ink">size</strong> (10, #25, مقاس 25) and <strong className="text-ink">words</strong>. Order, capitals and Arabic or English digits don&apos;t matter.</li>
          <li>Each word is swapped using the synonyms below: <span dir="rtl">بروب</span> becomes <em>probe</em>.</li>
          <li>Products whose name, brand or options carry those words are matched. A small spelling slip is forgiven.</li>
          <li>If a size was written, only products sold in that size count. Otherwise the customer is told the size isn&apos;t available and sees the nearest ones.</li>
          <li>A line that matches too little is shown as “not found” with suggestions, and is recorded here for you.</li>
        </ol>
      </Card>

      <Card title="Test a phrase">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); test(); }}>
          <input className="field flex-1 basis-56" dir="auto" value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="e.g. File K 10" aria-label="Phrase to test" />
          <button className="btn btn-primary btn-sm" disabled={pending || !phrase.trim()}>Test</button>
        </form>
        {tested && (
          <ul className="mt-4 space-y-4" aria-live="polite">
            {tested.items.map((it, i) => (
              <li key={i}>
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <strong dir="auto">{it.line}</strong>
                  <Badge tone={it.status === "found" ? "ok" : it.status === "size" ? "info" : "warn"}>{it.status === "found" ? "Match" : it.status === "size" ? `Size ${it.size} not available` : "Not found"}</Badge>
                  <span className="text-muted">quantity {it.qty}{it.size ? ` · size ${it.size}` : ""}</span>
                </p>
                <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                  {it.options.map((o, n) => (
                    <li key={o.id} className="flex items-center gap-3 p-2 text-sm">
                      <span className="relative size-10 shrink-0 overflow-hidden rounded-md bg-cloud">{o.image && <Image src={o.image} alt="" fill sizes="40px" className="object-contain" />}</span>
                      <span className="min-w-0 flex-1">{o.name}<span className="block text-xs text-muted" dir="auto">{[Object.values(o.preselect).join(" / "), o.note].filter(Boolean).join(" · ")}</span></span>
                      {it.pick === n ? <Badge tone="ok">Chosen</Badge> : it.status !== "found" && <Badge>Suggestion</Badge>}
                    </li>
                  ))}
                  {!it.options.length && <li className="p-3 text-sm text-muted">No product comes close.</li>}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Lines that found nothing or little (${misses.length})`}>
        {misses.length ? (
          <ul className="divide-y divide-line">
            {misses.map((m) => (
              <li key={m.term} className="py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-medium wrap-anywhere" dir="auto">{m.sample}</p>
                    <p className="text-xs text-muted">Seen {m.hits}× · last {new Date(m.lastSeen).toLocaleDateString("en-GB", { dateStyle: "medium" })}</p>
                  </div>
                  <Badge tone={(WHY[m.kind] ?? WHY.none).tone}>{(WHY[m.kind] ?? WHY.none).label}</Badge>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing(editing === m.term ? null : m.term)}>Make it a synonym</button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => act(() => dismissMiss(m.term), "Dismissed")}>Dismiss</button>
                </div>
                {editing === m.term && <div className="mt-3 rounded-xl bg-cloud p-3">{form(m.term, { ...EMPTY, alias: m.sample, miss: m.term }, () => setEditing(null))}</div>}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">Nothing waiting — every line customers checked matched a product.</p>}
      </Card>

      <Card title={`Synonyms (${synonyms.length})`}>
        <div className="mb-5 rounded-xl bg-cloud p-3">{form(added, EMPTY, undefined, () => setAdded((n) => n + 1))}</div>
        <input className="field mb-3 max-w-xs" placeholder="Filter…" aria-label="Filter synonyms" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <ul className="grid gap-x-6 md:grid-cols-2">
          {shown.map((a) => editing === a.id ? (
            <li key={a.id} className="rounded-xl bg-cloud p-3 md:col-span-2">
              {form(a.id, { id: a.id, alias: a.alias, kind: a.kind, term: a.kind === "word" ? a.term : "", target: a.target, targetName: a.kind === "word" ? "" : a.term }, () => setEditing(null))}
            </li>
          ) : (
            <li key={a.id} className="flex min-h-12 items-center gap-2 border-b border-line text-sm">
              <span className="min-w-0 flex-1 wrap-anywhere"><span dir="auto">{a.alias}</span><span className="mx-1.5 text-muted">→</span>{a.term}</span>
              {a.kind !== "word" && <Badge tone="info">{a.kind}</Badge>}
              <button type="button" aria-label={`Edit ${a.alias}`} onClick={() => setEditing(a.id)} className="grid size-11 place-items-center rounded-full text-muted hover:bg-cloud hover:text-navy"><Pencil className="size-3.5" /></button>
              <ConfirmButton message={`Delete the synonym “${a.alias}”?`} className="grid size-11 place-items-center rounded-full text-muted hover:bg-cloud hover:text-danger" onConfirm={() => act(() => deleteAlias(a.id), "Deleted")}>
                <X className="size-3.5" /><span className="sr-only">Delete {a.alias}</span>
              </ConfirmButton>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function SynonymForm({ initial, categories, pending, onSave, onCancel }: {
  initial: Draft; categories: { id: string; name: string }[]; pending: boolean; onSave: (d: Draft) => void; onCancel?: () => void;
}) {
  const [d, setD] = useState(initial);
  const ok = d.alias.trim().length >= 2 && (d.kind === "word" ? d.term.trim().length >= 2 : Boolean(d.target));
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (ok) onSave(d); }}>
      <label className="flex-1 basis-44"><span className="label">When a customer writes</span>
        <input className="field" dir="auto" value={d.alias} onChange={(e) => setD({ ...d, alias: e.target.value })} placeholder="بروب or GP" maxLength={120} /></label>
      <label className="basis-36"><span className="label">It means</span>
        <select className="field" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Kind, target: null, targetName: "" })}>
          <option value="word">a word</option><option value="product">one product</option><option value="category">a category</option>
        </select></label>
      <div className="flex-1 basis-56">
        {d.kind === "word" && <label><span className="label">The word in your product names</span><input className="field" dir="auto" value={d.term} onChange={(e) => setD({ ...d, term: e.target.value })} placeholder="probe" maxLength={120} /></label>}
        {d.kind === "category" && <label><span className="label">Category</span>
          <select className="field" value={d.target ?? ""} onChange={(e) => setD({ ...d, target: e.target.value || null })}>
            <option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>}
        {d.kind === "product" && (d.target
          ? <p className="flex min-h-11 items-center gap-2 text-sm"><strong className="min-w-0 flex-1">{d.targetName}</strong><button type="button" className="btn btn-ghost btn-sm" onClick={() => setD({ ...d, target: null, targetName: "" })}>Change</button></p>
          : <><span className="label">Product</span><ProductPicker placeholder="Search products…" onPick={(p) => setD({ ...d, target: p.id, targetName: p.name })} /></>)}
      </div>
      <button className="btn btn-primary btn-sm min-h-11" disabled={pending || !ok}>{d.id ? "Save" : "Add synonym"}</button>
      {onCancel && <button type="button" className="btn btn-ghost btn-sm min-h-11" onClick={onCancel}>Cancel</button>}
    </form>
  );
}
