"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { AlertCircle, Camera, Check, CheckCircle2, Loader2, MessageCircle, RotateCcw, Search, ShoppingBag } from "lucide-react";
import { checkList, type ListItem, type ListOption } from "@/app/list-actions";
import { readListPhoto } from "@/lib/ocr";
import { formatPrice } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { cart } from "@/lib/store";
import { cn } from "@/lib/utils";

const SAMPLE = "Mouth mirror x2\nTweezer\nكوريت عدد 1\nGlass slab\nWax knife";

// what one option costs: products with sizes are counted at their lowest price
const unit = (o: ListOption) => (o.variants ? o.variants.min : o.price);
const top = (o: ListOption) => (o.variants ? o.variants.max : o.price);

export function ListChecker({ whatsapp }: { whatsapp: string | null }) {
  const { locale } = useI18n();
  const egp = (n: number) => formatPrice(n, locale);
  const [text, setText] = useState("");
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [pick, setPick] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [ocr, setOcr] = useState<{ pct: number; stage: string } | null>(null);
  const [added, setAdded] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const run = (value = text) => {
    setError(null);
    setAdded(false);
    start(async () => {
      const r = await checkList(value);
      if (!r.ok) { setError(r.error); return; }
      setItems(r.items);
      // start with the cheapest option that's in stock for every line
      const first: Record<number, string> = {};
      r.items.forEach((it, i) => {
        const inStock = it.options.filter((o) => o.in_stock);
        const best = [...(inStock.length ? inStock : it.options)].sort((a, b) => unit(a) - unit(b))[0];
        if (best) first[i] = best.id;
      });
      setPick(first);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    });
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Choose a photo (JPG or PNG)."); return; }
    if (file.size > 15 * 1024 * 1024) { setError("That photo is too large (max 15 MB)."); return; }
    setError(null);
    setOcr({ pct: 0, stage: "Getting the reader ready (first time only)…" });
    try {
      const read = await readListPhoto(file, (pct, stage) => setOcr({ pct, stage }));
      if (!read.trim()) setError("We couldn't read any text in that photo. Try a sharper, straight-on photo, or type the list.");
      else setText((cur) => (cur.trim() ? `${cur.trim()}\n${read}` : read));
    } catch (e) {
      console.error("[ocr]", e);
      setError("Reading the photo didn't work on this device. Please type or paste the list instead.");
    } finally {
      setOcr(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // ---- totals ----
  const withOptions = (items ?? []).map((it, i) => ({ it, i })).filter(({ it }) => it.options.length);
  const chosen = withOptions.map(({ it, i }) => ({ it, o: it.options.find((o) => o.id === pick[i]) ?? it.options[0] }));
  const selectedTotal = chosen.reduce((n, { it, o }) => n + unit(o) * it.qty, 0);
  const cheapestTotal = withOptions.reduce((n, { it }) => n + Math.min(...it.options.map(unit)) * it.qty, 0);
  const topTotal = withOptions.reduce((n, { it }) => n + Math.max(...it.options.map(top)) * it.qty, 0);
  const found = (items ?? []).filter((it) => it.status !== "missing").length;
  const addable = chosen.filter(({ o }) => o.in_stock && !o.variants);
  const needSize = chosen.filter(({ o }) => o.in_stock && o.variants);

  const addAll = () => {
    for (const { it, o } of addable) {
      cart.add({ type: "product", id: o.id, variantId: null, snapshot: { slug: o.slug, name_en: o.name, name_ar: null, image: o.image, price: o.price, variantLabel: null } }, it.qty);
    }
    setAdded(true);
  };

  return (
    <>
      {/* ---------- the list ---------- */}
      <section className="container-x pb-6">
        <div className="grid gap-4 rounded-[2rem] border border-line bg-white p-4 shadow-[0_40px_80px_-60px_rgb(2_42_82/0.5)] sm:p-6 lg:grid-cols-[1fr_17rem] lg:gap-6">
          <div>
            <label htmlFor="list-text" className="label">Your list — one item per line</label>
            <textarea id="list-text" value={text} onChange={(e) => setText(e.target.value)} rows={9} maxLength={6000}
              placeholder={`Paste or type it, in English or Arabic. For example:\n${SAMPLE}`}
              className="field min-h-56 resize-y font-[inherit] leading-relaxed" dir="auto" />
            <p className="mt-2 text-xs text-muted">Quantities like “x2”, “عدد 2” or “(2)” are read automatically.</p>
          </div>
          <div className="flex flex-col gap-3">
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" id="list-photo" onChange={(e) => onPhoto(e.target.files?.[0])} />
            <label htmlFor="list-photo" aria-disabled={Boolean(ocr)}
              className={cn("flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-cloud px-4 py-6 text-center transition-colors hover:border-navy",
                ocr && "pointer-events-none opacity-70")}>
              {ocr ? <Loader2 className="size-6 animate-spin text-navy" /> : <Camera className="size-6 text-navy" />}
              <span className="font-medium text-navy">{ocr ? ocr.stage : "Add a photo of the list"}</span>
              {ocr ? (
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-white"><span className="block h-full bg-teal transition-[width]" style={{ width: `${ocr.pct}%` }} /></span>
              ) : (
                <span className="text-xs text-muted">The text appears in the box so you can fix it before checking. Printed lists work best.</span>
              )}
            </label>
            <button type="button" onClick={() => run()} disabled={pending || Boolean(ocr) || !text.trim()} className="btn btn-primary btn-lg w-full">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} {pending ? "Checking…" : "Check my list"}
            </button>
            {!text && (
              <button type="button" onClick={() => setText(SAMPLE)} className="min-h-11 text-sm text-teal-strong underline underline-offset-4">Try an example list</button>
            )}
          </div>
          {error && <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-sm text-danger lg:col-span-2"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p>}
        </div>
      </section>

      {/* ---------- results ---------- */}
      {items && (
        <section ref={resultsRef} className="container-x scroll-mt-24 pb-32 pt-6" aria-labelledby="list-results" aria-busy={pending}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
            <div>
              <h2 id="list-results" className="display text-[clamp(1.8rem,3.6vw,2.8rem)] leading-tight">
                We have <span className="accent text-teal-strong"><span dir="ltr">{found}</span> of <span dir="ltr">{items.length}</span></span>
              </h2>
              <p className="mt-1 text-muted">Pick the option you want for each item — the total updates as you go.</p>
            </div>
            {withOptions.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
                <dt className="text-muted">Cheapest set</dt><dd className="text-end font-semibold tabular-nums text-navy" dir="ltr">{egp(cheapestTotal)}</dd>
                <dt className="text-muted">Top-of-range set</dt><dd className="text-end font-semibold tabular-nums text-navy" dir="ltr">{egp(topTotal)}</dd>
              </dl>
            )}
          </div>

          <ol className="flex flex-col gap-4">
            {items.map((it, i) => <ItemCard key={i} n={i + 1} item={it} picked={pick[i]} onPick={(id) => { setPick((p) => ({ ...p, [i]: id })); setAdded(false); }} egp={egp} whatsapp={whatsapp} />)}
          </ol>

          <button type="button" onClick={() => { setItems(null); setText(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            className="btn btn-ghost btn-sm mt-8"><RotateCcw className="size-4" /> Check another list</button>
        </section>
      )}

      {/* ---------- total + add to cart ---------- */}
      {items && withOptions.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur-md">
          <div className="container-x flex items-center justify-between gap-3 py-3">
            <p className="text-sm">
              <span className="text-muted">Your picks · <span dir="ltr">{chosen.length}</span> items</span>
              <span className="block font-display text-xl font-semibold tabular-nums text-navy" dir="ltr">{egp(selectedTotal)}</span>
              {needSize.length > 0 && <span className="block text-xs text-muted">{needSize.length} need a size chosen on their page</span>}
            </p>
            {added ? (
              <Link href="/cart" className="btn btn-primary"><Check className="size-4" /> Added — view cart</Link>
            ) : (
              <button type="button" onClick={addAll} disabled={!addable.length} className="btn btn-primary">
                <ShoppingBag className="size-4" /> Add {addable.length} to cart
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function ItemCard({ n, item, picked, onPick, egp, whatsapp }: {
  n: number; item: ListItem; picked?: string; onPick: (id: string) => void; egp: (n: number) => string; whatsapp: string | null;
}) {
  const prices = item.options.flatMap((o) => [unit(o), top(o)]);
  const lo = prices.length ? Math.min(...prices) : 0, hi = prices.length ? Math.max(...prices) : 0;
  return (
    <li className="rounded-[1.5rem] border border-line bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-xs tabular-nums text-teal-strong" dir="ltr">{String(n).padStart(2, "0")}</span>
        <p className="min-w-0 flex-1 font-semibold wrap-anywhere" dir="auto">{item.line}</p>
        {item.qty > 1 && <span className="rounded-full bg-cloud px-2.5 py-1 text-xs font-medium" dir="ltr">× {item.qty}</span>}
        {item.status === "found" && <span className="inline-flex items-center gap-1 text-xs font-medium text-success"><CheckCircle2 className="size-3.5" /> Found</span>}
        {item.status === "close" && <span className="text-xs font-medium text-warn">Closest we have — please check</span>}
      </div>

      {item.status === "missing" ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-cloud p-3 text-sm text-muted">
          We couldn&apos;t find this one.
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Do you have: ${item.line}`)}`} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 font-medium text-navy underline underline-offset-4"><MessageCircle className="size-4" /> Ask us on WhatsApp</a>
          )}
        </p>
      ) : (
        <>
          <div role="radiogroup" aria-label={`Options for ${item.line}`} className="flex flex-col gap-2">
            {item.options.map((o) => {
              const on = o.id === picked;
              return (
                <div key={o.id} className={cn("flex items-center gap-3 rounded-xl border p-2 pe-3 transition-colors", on ? "border-navy bg-aqua/40" : "border-line")}>
                  <button type="button" role="radio" aria-checked={on} onClick={() => onPick(o.id)} disabled={!o.in_stock}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-start disabled:opacity-60">
                    <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-navy" : "border-line")}>
                      {on && <span className="size-2.5 rounded-full bg-navy" />}
                    </span>
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-cloud">
                      {o.image && <Image src={o.image} alt="" fill sizes="64px" className="object-contain p-1" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-snug wrap-anywhere">{o.name}</span>
                      {(o.brand || o.variants || !o.in_stock) && (
                        <span className="block text-xs text-muted">
                          {[o.brand, o.variants && `${o.variants.count} sizes/options`].filter(Boolean).join(" · ")}
                          {!o.in_stock && <span className="text-danger">{o.brand || o.variants ? " · " : ""}Out of stock</span>}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-end tabular-nums" dir="ltr">
                      {o.variants && o.variants.max > o.variants.min ? (
                        <><span className="block text-xs text-muted">from</span><span className="font-semibold text-navy">{egp(o.variants.min)}</span></>
                      ) : (
                        <>
                          <span className="block font-semibold text-navy">{egp(o.price)}</span>
                          {o.compare_at_price && o.compare_at_price > o.price && <span className="block text-xs text-muted line-through">{egp(o.compare_at_price)}</span>}
                        </>
                      )}
                    </span>
                  </button>
                  <Link href={`/products/${o.slug}`} target="_blank" className="hidden min-h-11 shrink-0 items-center text-xs text-teal-strong underline underline-offset-4 sm:inline-flex">View</Link>
                </div>
              );
            })}
          </div>
          {hi > lo && (
            <p className="mt-3 text-sm text-muted">
              Prices for this item run from <strong className="text-ink" dir="ltr">{egp(lo)}</strong> to <strong className="text-ink" dir="ltr">{egp(hi)}</strong>
              {" "}— a difference of <strong className="text-ink" dir="ltr">{egp(hi - lo)}</strong>{item.qty > 1 && <> each</>}. The gap is usually the brand and where it&apos;s made; open an item to compare.
            </p>
          )}
        </>
      )}
    </li>
  );
}
