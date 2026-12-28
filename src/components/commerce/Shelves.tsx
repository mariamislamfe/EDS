import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import type { Dictionary, Locale } from "@/lib/i18n";
import { Rail } from "@/components/ui/Rail";
import { ProductCard } from "./ProductCard";
import { ShelfStrip } from "./ShelfStrip";
import { CollapsibleShelves } from "./CollapsibleShelves";

export type Shelf = { id: string; title: string; href?: string; count?: number; products: CatalogProduct[] };

/**
 * A page of shelves: a sticky strip naming every shelf (tap one to jump to it),
 * then each shelf as a heading with its products underneath.
 * `collapsible`: every shelf starts closed and opens its products in place when tapped,
 * which keeps a page with many shelves short.
 */
export function Shelves({ shelves, t, locale, label, title, collapsible, strip = true }: {
  shelves: Shelf[]; t: Dictionary; locale: Locale; label: string; title?: React.ReactNode; collapsible?: boolean;
  /** the sticky strip of shelf names */
  strip?: boolean;
}) {
  const list = shelves.filter((s) => s.products.length > 0);
  if (!list.length) return null;
  if (collapsible) {
    return (
      <section aria-label={label} className="pb-10">
        {title && <div className="container-x pt-14 lg:pt-20">{title}</div>}
        <CollapsibleShelves label={label} shelves={list.map((s) => ({
          id: s.id, title: s.title, href: s.href, count: s.count ?? s.products.length,
          thumbs: s.products.map((p) => p.image_url).filter((u): u is string => Boolean(u)).slice(0, 4),
          productIds: s.products.map((p) => p.id),
        }))} />
      </section>
    );
  }
  return (
    <section aria-label={label} className="pb-10">
      {title && <div className="container-x pt-14 lg:pt-20">{title}</div>}
      {strip && <ShelfStrip items={list.map((s) => ({ id: s.id, title: s.title }))} label={label} />}
      {list.map((s, i) => (
        <section key={s.id} id={`shelf-${s.id}`} aria-labelledby={`shelf-${s.id}-title`}
          className="container-x scroll-mt-20 pt-10 lg:pt-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4 lg:pe-28">
            <div className="flex min-w-0 items-baseline gap-3">
              <span className="font-mono text-xs tabular-nums text-teal-strong" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
              <h2 id={`shelf-${s.id}-title`} className="min-w-0 text-[clamp(1.35rem,2.4vw,2rem)] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">{s.title}</h2>
              {s.count != null && <span className="shrink-0 text-sm text-muted">{s.count} products</span>}
            </div>
            {s.href && (
              <Link href={s.href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-navy hover:text-teal-strong">
                {t.common.seeAll} <ArrowUpRight className="size-4" />
              </Link>
            )}
          </div>
          <Rail label={s.title}>
            {s.products.map((p) => <ProductCard key={p.id} product={p} locale={locale} t={t} />)}
          </Rail>
        </section>
      ))}
    </section>
  );
}
