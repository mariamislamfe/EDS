import Link from "next/link";
import { Suspense } from "react";
import type { CategoryCount } from "@/lib/catalog";
import type { BrowseFilters } from "@/lib/types";
import { pick, type Dictionary, type Locale } from "@/lib/i18n";
import { cn, withParams } from "@/lib/utils";
import { Listing, type SearchParams } from "./Listing";
import { ListingSkeleton } from "./ListingSkeleton";
import { StripScroller } from "./StripScroller";

export type StripItem = { slug: string; name: string; count: number };

/**
 * A row of category tabs (scrolls sideways when it does not fit). Each tab
 * filters the page below it: it only changes `?category=`, and keeps the
 * scroll position, so the products appear right under the strip.
 */
export function CategoryStrip({ basePath, items, active, allLabel, tone = "light", keep = {}, label, href }: {
  basePath: string;
  /** where a tab goes (null = the "all" tab); by default it sets `?category=` on basePath */
  href?: (slug: string | null) => string;
  items: StripItem[];
  active: string | null;
  allLabel: string;
  tone?: "light" | "dark";
  keep?: Record<string, string>;
  label: string;
}) {
  if (!items.length) return null;
  const dark = tone === "dark";
  const tab = (on: boolean) => cn(
    "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[0.92rem] font-medium transition-colors duration-300",
    dark
      ? on ? "border-teal bg-teal text-navy-deep" : "border-white/20 bg-white/[0.06] text-white/85 backdrop-blur-md hover:border-white hover:bg-white hover:text-navy-deep"
      : on ? "border-navy bg-navy text-white" : "border-line bg-white text-navy-deep hover:border-navy hover:bg-navy hover:text-white",
  );
  const link = href ?? ((slug: string | null) => withParams(basePath, {}, slug ? { ...keep, category: slug } : keep));
  // a section with no products yet shows no number
  const count = (on: boolean, n: number) => n > 0 && (
    <span className={cn("text-[0.72rem] tabular-nums", on ? "opacity-70" : dark ? "text-white/50" : "text-muted")} dir="ltr">{n}</span>
  );
  return (
    <nav aria-label={label} className="-mx-4 sm:-mx-6 lg:mx-0">
      <StripScroller dark={dark} label={label}>
      <ul className="flex w-max gap-2 px-4 py-0.5 sm:px-6 lg:px-0">
        <li>
          <Link href={link(null)} scroll={false} aria-current={!active ? "page" : undefined} className={tab(!active)}>
            {allLabel}
          </Link>
        </li>
        {items.map((c) => {
          const on = active === c.slug;
          return (
            <li key={c.slug}>
              <Link href={link(c.slug)} scroll={false} aria-current={on ? "page" : undefined} className={tab(on)}>
                {c.name}{count(on, c.count)}
              </Link>
            </li>
          );
        })}
      </ul>
      </StripScroller>
    </nav>
  );
}

/** Top-level categories with products (or every one, with keepEmpty), in the dashboard's order, as strip tabs. */
export function stripItems(cats: CategoryCount[], locale: Locale, only?: (c: CategoryCount) => boolean, keepEmpty = false): StripItem[] {
  return cats
    .filter((c) => !c.parent_id && (keepEmpty || c.products > 0) && (!only || only(c)))
    .map((c) => ({ slug: c.slug, name: pick(locale, c.name_en, c.name_ar), count: c.products }));
}

/**
 * The products of the category picked in the strip: its sub-categories (types)
 * on the start side, then the usual filters and the grid.
 */
export function CategoryBrowse({ basePath, searchParams, cats, category, fixed = {}, keep = {}, hide, empty, t, locale }: {
  basePath: string;
  /** filters the page already answers, e.g. "Shop for" and "Academic year" on Dentists */
  hide?: string[];
  /** shown instead of the grid while the category has no products yet */
  empty?: React.ReactNode;
  searchParams: SearchParams;
  cats: CategoryCount[];
  category: CategoryCount;
  fixed?: BrowseFilters;
  keep?: Record<string, string>;
  t: Dictionary;
  locale: Locale;
}) {
  const children = cats.filter((c) => c.parent_id === category.id && c.products > 0);
  const subSlug = typeof searchParams.sub === "string" ? searchParams.sub : null;
  const sub = children.find((c) => c.slug === subSlug) ?? null;
  const name = pick(locale, category.name_en, category.name_ar);
  const description = pick(locale, category.description_en ?? null, category.description_ar ?? null);
  const base = { ...keep, category: category.slug };
  const side = children.length ? {
    title: locale === "ar" ? "الأنواع" : "Types",
    items: [
      { label: locale === "ar" ? `كل ${name}` : `All ${name}`, href: withParams(basePath, {}, base), count: category.products, active: !sub },
      ...children.map((c) => ({ label: pick(locale, c.name_en, c.name_ar), href: withParams(basePath, {}, { ...base, sub: c.slug }), count: c.products, active: sub?.id === c.id })),
    ],
  } : undefined;

  return (
    <section id="browse" aria-labelledby="browse-title" className="container-x scroll-mt-24 py-10 lg:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0">
          <h2 id="browse-title" className="text-[clamp(1.8rem,3.4vw,2.8rem)] font-semibold leading-[1.02] tracking-[-0.04em] [overflow-wrap:anywhere]">
            {sub ? <>{pick(locale, sub.name_en, sub.name_ar)} <span className="text-muted">· {name}</span></> : name}
          </h2>
          {description && !sub && <p className="mt-2 max-w-2xl text-muted">{description}</p>}
        </div>
        <p className="text-sm text-muted"><span dir="ltr">{(sub ?? category).products}</span> products</p>
      </div>
      {category.products === 0 && empty ? empty : (
        <Suspense key={JSON.stringify(searchParams)} fallback={<ListingSkeleton />}>
          <Listing basePath={basePath} searchParams={searchParams} keep={sub ? { ...base, sub: sub.slug } : base}
            fixed={{ ...fixed, category: (sub ?? category).slug }} hide={hide} side={side} t={t} locale={locale} />
        </Suspense>
      )}
    </section>
  );
}
