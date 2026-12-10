"use client";
import Image from "next/image";
import { ArrowDown, ArrowUp, ExternalLink, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { saveShowcase } from "@/lib/admin/showcase-actions";
import { cn } from "@/lib/utils";
import { Badge, Card, ConfirmButton, Field, ProductPicker, Toggle, useToast, type PickedProduct } from "./ui";

type Product = { id: string; name: string; image: string | null; price: number; published?: boolean };
export type ShowcaseRow = { title_en: string; title_ar: string; is_published: boolean; products: Product[] };
type World = "students" | "dentists";

const move = <T,>(list: T[], i: number, d: -1 | 1) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

/**
 * Sections of the Students / Dentists pages: a heading with hand-picked products
 * under it. Arrange sections and products with the arrows, then save the page.
 */
export function ShowcaseManager({ students, dentists }: { students: ShowcaseRow[]; dentists?: ShowcaseRow[] }) {
  const [world, setWorld] = useState<World>("students");
  const [data, setData] = useState<Record<World, ShowcaseRow[]>>({ students, dentists: dentists ?? [] });
  const worlds: World[] = dentists ? ["students", "dentists"] : ["students"];
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const sections = data[world];
  const setSections = (next: ShowcaseRow[]) => { setData((d) => ({ ...d, [world]: next })); setDirty(true); };
  const patch = (i: number, v: Partial<ShowcaseRow>) => setSections(sections.map((s, k) => (k === i ? { ...s, ...v } : s)));

  const save = () => start(async () => {
    const r = await saveShowcase({
      world,
      sections: sections.map((s) => ({ title_en: s.title_en, title_ar: s.title_ar, is_published: s.is_published, product_ids: s.products.map((p) => p.id) })),
    });
    if (!r.ok) { toast(r.error, "error"); return; }
    setDirty(false);
    toast(`${world === "students" ? "Students" : "Dentists"} page saved`);
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={cn("inline-flex rounded-full bg-cloud p-1", worlds.length < 2 && "invisible")} role="tablist" aria-label="Page">
          {worlds.map((w) => (
            <button key={w} type="button" role="tab" aria-selected={world === w}
              onClick={() => { if (dirty && !confirm("You have unsaved changes on this page. Switch anyway?")) return; setDirty(false); setWorld(w); }}
              className={cn("h-10 rounded-full px-5 text-sm", world === w ? "bg-navy text-white" : "text-ink")}>
              {w === "students" ? "Students page" : "Dentists page"}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <a href={`/${world}`} target="_blank" className="btn btn-ghost btn-sm"><ExternalLink className="size-4" /> View page</a>
          <button type="button" className="btn btn-primary btn-sm" disabled={pending || !dirty} onClick={save}>{pending ? "Saving…" : dirty ? "Save page" : "Saved"}</button>
        </div>
      </div>

      {world === "dentists" && !sections.length && (
        <p className="rounded-xl bg-mist p-4 text-sm text-navy">No sections yet, so the Dentists page shows every category with its best sellers. Add a section to choose the categories and products yourself.</p>
      )}

      {sections.map((s, i) => (
        <Card key={i} title={`Section ${i + 1}`} actions={
          <span className="flex items-center">
            <button type="button" onClick={() => setSections(move(sections, i, -1))} className="grid size-9 place-items-center text-muted hover:text-navy" aria-label="Move section up"><ArrowUp className="size-4" /></button>
            <button type="button" onClick={() => setSections(move(sections, i, 1))} className="grid size-9 place-items-center text-muted hover:text-navy" aria-label="Move section down"><ArrowDown className="size-4" /></button>
            <ConfirmButton className="grid h-9 place-items-center px-2 text-sm text-danger" message="Remove this section?" onConfirm={() => setSections(sections.filter((_, k) => k !== i))}>Remove</ConfirmButton>
          </span>
        }>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Heading (English)"><input className="field" dir="ltr" required maxLength={80} value={s.title_en} placeholder="e.g. Operative kit" onChange={(e) => patch(i, { title_en: e.target.value })} /></Field>
            <Field label="Heading (Arabic)"><input className="field" dir="rtl" maxLength={80} value={s.title_ar} onChange={(e) => patch(i, { title_ar: e.target.value })} /></Field>
          </div>
          <div className="mt-4"><Toggle checked={s.is_published} onChange={(v) => patch(i, { is_published: v })} label="Show on the page" /></div>
          <div className="mt-5">
            <p className="label mb-2">Products ({s.products.length})</p>
            <ProductPicker exclude={s.products.map((p) => p.id)} onPick={(p: PickedProduct) => patch(i, { products: [...s.products, p] })} />
            {s.products.length > 0 ? (
              <ul className="mt-3 divide-y divide-line">
                {s.products.map((p, k) => (
                  <li key={p.id} className="flex items-center gap-3 py-2">
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-cloud">{p.image && <Image src={p.image} alt="" fill sizes="40px" className="object-contain p-1" />}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                    {p.published === false && <Badge tone="warn">Draft — hidden</Badge>}
                    <span className="flex">
                      <button type="button" onClick={() => patch(i, { products: move(s.products, k, -1) })} className="grid size-8 place-items-center text-muted hover:text-navy" aria-label="Move up"><ArrowUp className="size-4" /></button>
                      <button type="button" onClick={() => patch(i, { products: move(s.products, k, 1) })} className="grid size-8 place-items-center text-muted hover:text-navy" aria-label="Move down"><ArrowDown className="size-4" /></button>
                      <button type="button" onClick={() => patch(i, { products: s.products.filter((x) => x.id !== p.id) })} className="grid size-8 place-items-center text-muted hover:text-danger" aria-label="Remove product"><X className="size-4" /></button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-muted">Search above to add products to this section.</p>}
          </div>
        </Card>
      ))}

      <button type="button" onClick={() => setSections([...sections, { title_en: "", title_ar: "", is_published: true, products: [] }])}
        className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-sm font-medium text-navy hover:border-navy">
        <Plus className="size-4" /> Add a section
      </button>
      {dirty && <button type="button" className="btn btn-primary self-end" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save page"}</button>}
    </div>
  );
}
