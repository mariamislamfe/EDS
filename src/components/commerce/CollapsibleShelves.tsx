"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { productsByIds } from "@/app/actions";
import type { CatalogProduct } from "@/lib/types";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Rail } from "@/components/ui/Rail";
import { ProductCard } from "./ProductCard";
import { ShelfStrip } from "./ShelfStrip";

export type CollapsibleShelf = {
  id: string; title: string; href?: string; count?: number; thumbs: string[];
  /** the shelf's products, fetched the first time it is opened (keeps the page light) */
  productIds: string[];
};

/**
 * Shelves that start closed: each one is a single row (name, product count, a few
 * thumbnails). Tapping the row opens its products right under it, on the same page.
 * Picking a name in the sticky strip opens that shelf and scrolls to it.
 */
export function CollapsibleShelves({ shelves, label }: { shelves: CollapsibleShelf[]; label: string }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [products, setProducts] = useState<Record<string, CatalogProduct[]>>({});
  const asked = useRef(new Set<string>());

  // each shelf's cards are fetched once: on hover/focus (so they're usually ready by the tap) or when it opens
  const load = (id: string) => {
    if (asked.current.has(id)) return;
    asked.current.add(id);
    const ids = shelves.find((s) => s.id === id)?.productIds ?? [];
    productsByIds(ids)
      .then((rows) => {
        const byId = new Map(rows.map((r) => [r.id, r]));
        setProducts((cur) => ({ ...cur, [id]: ids.map((x) => byId.get(x)).filter((x): x is CatalogProduct => Boolean(x)) }));
      })
      .catch(() => { asked.current.delete(id); });
  };
  useEffect(() => { open.forEach(load); }); // load() is idempotent, so running after every render is cheap

  // a link straight to a shelf (#shelf-<id>) arrives with that shelf open
  useEffect(() => {
    const id = decodeURIComponent(location.hash.replace(/^#shelf-/, ""));
    if (id && id !== location.hash && shelves.some((s) => s.id === id)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL hash after hydration
      setOpen(new Set([id]));
      requestAnimationFrame(() => document.getElementById(`shelf-${id}`)?.scrollIntoView({ block: "start" }));
    }
  }, [shelves]);

  const toggle = (id: string) => setOpen((cur) => {
    const next = new Set(cur);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const ar = locale === "ar";
  return (
    <>
      <ShelfStrip items={shelves.map((s) => ({ id: s.id, title: s.title }))} label={label}
        onPick={(id) => setOpen((cur) => (cur.has(id) ? cur : new Set(cur).add(id)))} />
      <div className="container-x pt-6">
        <ul className="border-t border-line">
          {shelves.map((s, i) => {
            const isOpen = open.has(s.id);
            return (
              <li key={s.id} id={`shelf-${s.id}`} className="scroll-mt-20 border-b border-line">
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => toggle(s.id)} onPointerEnter={() => load(s.id)} onFocus={() => load(s.id)} aria-expanded={isOpen} aria-controls={`shelf-${s.id}-panel`}
                    className="group flex min-h-18 min-w-0 flex-1 items-center gap-3 py-3 text-start sm:gap-5">
                    <span className="w-7 shrink-0 font-mono text-xs tabular-nums text-teal-strong" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[clamp(1.1rem,2vw,1.6rem)] font-semibold leading-tight tracking-[-0.02em] text-ink wrap-anywhere group-hover:text-navy">{s.title}</span>
                      {s.count != null && (
                        <span className="mt-0.5 block text-sm text-muted">
                          <span dir="ltr">{s.count}</span> {ar ? "منتج" : "products"}
                        </span>
                      )}
                    </span>
                    {/* a peek at what's inside, so a closed shelf still says what it holds */}
                    {!isOpen && s.thumbs.length > 0 && (
                      <span aria-hidden className="hidden shrink-0 -space-x-3 sm:flex">
                        {[...new Set(s.thumbs)].slice(0, 4).map((src) => (
                          <span key={src} className="relative size-12 overflow-hidden rounded-full border-2 border-white bg-cloud">
                            <Image src={src} alt="" fill sizes="64px" className="object-contain p-1" />
                          </span>
                        ))}
                      </span>
                    )}
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-full border transition-[transform,background-color,border-color,color] duration-300",
                      isOpen ? "rotate-180 border-navy bg-navy text-white" : "border-line text-navy group-hover:border-navy")}>
                      <ChevronDown className="size-5" />
                    </span>
                  </button>
                </div>
                <div id={`shelf-${s.id}-panel`} hidden={!isOpen} className="pb-8">
                  {/* on desktop the rail's arrows sit at the end of this row */}
                  <div className="flex items-start justify-end lg:min-h-17 lg:pe-28">
                    {s.href && (
                      <Link href={s.href} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-navy hover:text-teal-strong lg:mb-0">
                        {t.common.seeAll} <ArrowUpRight className="size-4" />
                      </Link>
                    )}
                  </div>
                  {isOpen && (products[s.id] ? (
                    <Rail label={s.title}>
                      {products[s.id].map((p) => <ProductCard key={p.id} product={p} locale={locale} t={t} />)}
                    </Rail>
                  ) : (
                    <div aria-busy="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-4">
                      {Array.from({ length: 5 }, (_, k) => <div key={k} className={cn("skeleton aspect-[3/4] rounded-[1.5rem]", k > 1 && "hidden sm:block", k > 2 && "sm:hidden md:block", k > 3 && "md:hidden lg:block")} />)}
                    </div>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
