"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { deleteAlias, dismissMiss, saveAlias } from "@/lib/admin/list-helper-actions";
import { Card, useToast } from "./ui";

type Miss = { term: string; sample: string; hits: number; lastSeen: string };

export function ListHelperManager({ misses, aliases }: { misses: Miss[]; aliases: { id: string; alias: string; term: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [means, setMeans] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState({ alias: "", term: "" });
  const [filter, setFilter] = useState("");

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string) => start(async () => {
    const r = await fn();
    if (r.ok) { toast(done); router.refresh(); } else toast(r.error ?? "Something went wrong", "error");
  });

  const shown = aliases.filter((a) => !filter || `${a.alias} ${a.term}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="flex flex-col gap-6">
      <Card title={`Lines no product matched (${misses.length})`}>
        {misses.length ? (
          <>
            <p className="mb-3 text-sm text-muted">
              For each line, type the product name (or a word from it) as it appears in your store — for example
              {" "}<span dir="rtl">مسبار</span> → <em>probe</em>. If you simply don&apos;t sell it, dismiss it.
            </p>
            <ul className="divide-y divide-line">
              {misses.map((m) => (
                <li key={m.term} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-medium wrap-anywhere" dir="auto">{m.sample}</p>
                    <p className="text-xs text-muted">Seen {m.hits}× · last {new Date(m.lastSeen).toLocaleDateString("en-GB", { dateStyle: "medium" })}</p>
                  </div>
                  <form className="flex flex-1 basis-72 gap-2" onSubmit={(e) => {
                    e.preventDefault();
                    const term = (means[m.term] ?? "").trim();
                    if (term) act(() => saveAlias({ alias: m.term, term }), `Saved — “${m.sample}” now finds “${term}”`);
                  }}>
                    <input className="field flex-1" placeholder="means… (e.g. probe)" aria-label={`What “${m.sample}” means`}
                      value={means[m.term] ?? ""} onChange={(e) => setMeans({ ...means, [m.term]: e.target.value })} />
                    <button className="btn btn-primary btn-sm" disabled={pending || !(means[m.term] ?? "").trim()}>Save</button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => act(() => dismissMiss(m.term), "Dismissed")}>Dismiss</button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="text-sm text-muted">Nothing waiting — every line students checked matched a product.</p>}
      </Card>

      <Card title={`Words it knows (${aliases.length})`}>
        <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          act(() => saveAlias(draft), "Word added");
          setDraft({ alias: "", term: "" });
        }}>
          <input className="field flex-1 basis-40" dir="auto" placeholder="Word on lists (e.g. مراية)" aria-label="Word as students write it"
            value={draft.alias} onChange={(e) => setDraft({ ...draft, alias: e.target.value })} required minLength={2} />
          <input className="field flex-1 basis-40" placeholder="Search for (e.g. mirror)" aria-label="What to search for"
            value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value })} required minLength={2} />
          <button className="btn btn-primary btn-sm" disabled={pending}>Add</button>
        </form>
        <input className="field mb-3 max-w-xs" placeholder="Filter…" aria-label="Filter words" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <ul className="flex flex-wrap gap-2">
          {shown.map((a) => (
            <li key={a.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-1 ps-3 pe-1 text-sm">
              <span dir="auto">{a.alias}</span><span className="text-muted">→</span><span>{a.term}</span>
              <button type="button" aria-label={`Remove ${a.alias}`} disabled={pending} onClick={() => act(() => deleteAlias(a.id), "Removed")}
                className="grid size-8 place-items-center rounded-full text-muted hover:bg-cloud hover:text-danger"><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
