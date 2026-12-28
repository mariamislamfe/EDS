"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { Check, CheckCircle2, MessageCircle, Minus, ShoppingBag, Undo2 } from "lucide-react";
import { EdsSelect } from "@/components/ui/EdsSelect";
import type { ListItem, ListOption } from "@/lib/list-check";
import { cart } from "@/lib/store";
import { cn, variantLabel } from "@/lib/utils";

/** One answer of the list chat. `pick`: the product chosen per line; `opts`: its size, colour… */
export type ListState = { items: ListItem[]; pick: Record<number, string | null>; opts: Record<string, Record<string, string>>; removed: number[]; undo: number | null; added: boolean };

export const startState = (items: ListItem[]): ListState => ({
  items, removed: [], undo: null, added: false,
  pick: Object.fromEntries(items.map((it, i) => [i, it.pick == null ? null : it.options[it.pick].id])),
  opts: Object.fromEntries(items.flatMap((it, i) => it.options.map((o) => [`${i}:${o.id}`, o.preselect]))),
});

const lowest = (o: ListOption) => (o.variants.length ? Math.min(...o.variants.map((v) => v.price)) : o.price);
const values = (o: ListOption, name: string) => [...new Set(o.variants.map((v) => v.options[name]).filter(Boolean))];

function resolve(o: ListOption, sel: Record<string, string>) {
  const names = o.option_names.filter((n) => values(o, n).length > 0);
  const fits = o.variants.filter((v) => names.every((n) => !sel[n] || !v.options[n] || v.options[n] === sel[n]));
  const complete = !o.variants.length || (names.every((n) => sel[n] || fits.every((v) => !v.options[n])) && fits.length > 0);
  const variant = o.variants.length && complete ? fits[0] : null;
  const price = variant ? variant.price : fits.length ? Math.min(...fits.map((v) => v.price)) : lowest(o);
  return { names, complete, variant, price, inStock: variant ? variant.in_stock : o.in_stock };
}

export function ListResult({ s, set, egp, whatsapp }: { s: ListState; set: (fn: (s: ListState) => ListState) => void; egp: (n: number) => string; whatsapp: string | null }) {
  const { undo } = s;
  useEffect(() => {
    if (undo == null) return;
    const id = setTimeout(() => set((x) => (x.undo === undo ? { ...x, undo: null } : x)), 7000);
    return () => clearTimeout(id);
  }, [undo, set]);

  const rows = s.items.map((it, i) => {
    const o = it.options.find((x) => x.id === s.pick[i]) ?? null;
    return { it, i, o, r: o && resolve(o, s.opts[`${i}:${o.id}`] ?? {}) };
  }).filter((x) => !s.removed.includes(x.i));
  const chosen = rows.filter((x) => x.o && x.r!.inStock);
  const ready = chosen.filter((x) => x.r!.complete), waiting = chosen.length - ready.length;
  const total = chosen.reduce((n, x) => n + x.r!.price * x.it.qty, 0);

  const pick = (i: number, id: string) => set((x) => ({ ...x, pick: { ...x.pick, [i]: id }, added: false }));
  const option = (i: number, id: string, name: string, v: string) => set((x) => ({ ...x, added: false, opts: { ...x.opts, [`${i}:${id}`]: { ...x.opts[`${i}:${id}`], [name]: v } } }));
  const remove = (i: number) => set((x) => ({ ...x, removed: [...x.removed, i], undo: i, added: false }));
  const restore = (i: number) => set((x) => ({ ...x, removed: x.removed.filter((n) => n !== i), undo: null, added: false }));
  const addAll = () => {
    for (const { it, o, r } of ready) {
      cart.add({ type: "product", id: o!.id, variantId: r!.variant?.id ?? null, snapshot: { slug: o!.slug, name_en: o!.name, name_ar: null, image: o!.image, price: r!.price, variantLabel: r!.variant ? variantLabel(r!.variant.options) : null } }, it.qty);
    }
    set((x) => ({ ...x, added: true }));
  };

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
      <ol className="divide-y divide-line">
        {rows.map(({ it, i, o, r }) => (
          <li key={i} className="p-3">
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="min-w-0 flex-1 truncate" dir="auto">{it.line}</span>
              {it.qty > 1 && <span dir="ltr">× {it.qty}</span>}
              {it.status === "found" && <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-label="Found" />}
              {it.status === "size" && <span className="shrink-0 font-medium text-warn">size {it.size} unavailable</span>}
              {it.status === "missing" && <span className="shrink-0 font-medium text-muted">not found</span>}
              <button type="button" onClick={() => remove(i)} aria-label={`Remove ${it.line}`} title="Remove"
                className="-my-2 -me-2 grid size-11 shrink-0 place-items-center text-navy"><span className="grid size-7 place-items-center rounded-full ring-1 ring-line transition-colors hover:bg-navy hover:text-white"><Minus className="size-3.5" /></span></button>
            </div>

            {!o && (
              <div className="mt-1 text-sm">
                <p className="text-muted">
                  {it.status === "size" ? `We don't have size ${it.size} on its own. Closest we do have:` : it.options.length ? "Not found. Did you mean one of these?" : "Not in our store."}
                </p>
                {it.options.length > 0 && (
                  <EdsSelect className="mt-1.5" label={`Alternatives for ${it.line}`} placeholder={it.status === "size" ? "See the nearest alternatives" : "See suggestions"} value={null} onChange={(id) => pick(i, id)} items={it.options.map((x) => productItem(x, egp))} />
                )}
                {whatsapp && !it.options.length && (
                  <a href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Do you have: ${it.line}`)}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 font-medium text-navy underline underline-offset-4"><MessageCircle className="size-3.5" /> Ask on WhatsApp</a>
                )}
              </div>
            )}

            {o && r && (
              <div className="mt-1 space-y-2">
                {it.options.length > 1
                  ? <EdsSelect label={`Product for ${it.line}`} value={o.id} onChange={(id) => pick(i, id)} items={it.options.map((x) => ({ ...productItem(x, egp), ...(x.id === o.id && { price: egp(r.price) }) }))} />
                  : <SingleProduct o={o} price={egp(r.price)} />}
                {o.note && <p className="text-xs text-warn">{o.note}</p>}
                {r.names.filter((n) => values(o, n).length > 1).map((n) => {
                  const sel = s.opts[`${i}:${o.id}`] ?? {};
                  const list = values(o, n).map((v) => {
                    const left = o.variants.filter((x) => x.options[n] === v && r.names.every((k) => k === n || !sel[k] || !x.options[k] || x.options[k] === sel[k]));
                    return { v, ok: left.some((x) => x.in_stock) };
                  });
                  return (
                    <div key={n} role="group" aria-label={n}>
                      <p className="mb-1 text-xs font-medium text-navy-deep"><span dir="auto">{n}</span>{!sel[n] && <span className="ms-1 text-warn">— choose one</span>}</p>
                      {list.length <= 6 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {list.map(({ v, ok }) => (
                            <button key={v} type="button" aria-pressed={sel[n] === v} disabled={!ok && sel[n] !== v} onClick={() => option(i, o.id, n, v)} dir="auto"
                              className={cn("min-h-11 min-w-11 rounded-xl border px-3 text-sm transition-colors disabled:opacity-40", sel[n] === v ? "border-navy bg-navy text-white" : "border-line bg-white text-navy-deep hover:border-navy")}>{v}</button>
                          ))}
                        </div>
                      ) : (
                        <EdsSelect label={n} value={sel[n] ?? null} onChange={(v) => option(i, o.id, n, v)} items={list.map(({ v, ok }) => ({ value: v, label: v, disabled: !ok && sel[n] !== v }))} />
                      )}
                    </div>
                  );
                })}
                {r.complete && !r.inStock && <p className="text-xs text-danger">Out of stock</p>}
              </div>
            )}
          </li>
        ))}
        {!rows.length && <li className="p-3 text-sm text-muted">Every item was removed.</li>}
      </ol>

      {undo != null && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-3 text-sm" role="status">
          <span className="min-w-0 truncate text-muted">Removed <span dir="auto">{s.items[undo].line}</span></span>
          <button type="button" onClick={() => restore(undo)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-navy underline underline-offset-4"><Undo2 className="size-4" /> Undo</button>
        </div>
      )}
      {chosen.length > 0 && (
        <div className="flex items-center justify-between gap-3 bg-mist/60 p-3">
          <span className="text-sm" aria-live="polite">
            <span className="block text-xs text-muted">{waiting ? "Total from" : "Total"}</span>
            <span className="font-semibold tabular-nums text-navy" dir="ltr">{egp(total)}</span>
          </span>
          {s.added
            ? <Link href="/cart" className="btn btn-primary btn-sm min-h-11"><Check className="size-4" /> View cart</Link>
            : <button type="button" onClick={addAll} disabled={waiting > 0} className="btn btn-primary btn-sm min-h-11">
                {waiting ? `Choose options for ${waiting} ${waiting === 1 ? "item" : "items"}` : <><ShoppingBag className="size-4" /> Add {ready.length} to cart</>}
              </button>}
        </div>
      )}
    </div>
  );
}

const productItem = (o: ListOption, egp: (n: number) => string) => ({
  value: o.id, label: o.name, image: o.image, price: egp(resolve(o, o.preselect).price), disabled: !o.in_stock,
  sub: !o.in_stock ? "Out of stock" : o.note ?? o.brand,
});

function SingleProduct({ o, price }: { o: ListOption; price: string }) {
  return (
    <Link href={`/products/${o.slug}`} className="flex min-h-11 items-center gap-2.5 text-navy-deep">
      <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-cloud">{o.image && <Image src={o.image} alt="" fill sizes="44px" className="cutout object-contain p-1" />}</span>
      <span className="min-w-0 flex-1 text-sm font-medium leading-snug hover:underline" dir="auto">{o.name}</span>
      <span className="shrink-0 text-sm font-semibold tabular-nums" dir="ltr">{price}</span>
    </Link>
  );
}
