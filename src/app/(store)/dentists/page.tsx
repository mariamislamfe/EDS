import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { browseProducts, dentistTypes, getBanners, getDentistProductIds, getDentistsTaxonomy, getSettings, getSpecialties, getSpecialtyTypes, getTaxonomyCounts } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import type { BrowseFilters } from "@/lib/types";
import { withParams } from "@/lib/utils";
import { BrandStrip } from "@/components/home/Sections";
import { MotionReady } from "@/components/fx/MotionLayer";
import { SpecialtyStrip } from "@/components/catalog/SpecialtyStrip";
import { TypeRow, type TypeItem } from "@/components/catalog/TypeRow";
import { Listing, type SearchParams } from "@/components/catalog/Listing";
import { ListingSkeleton } from "@/components/catalog/ListingSkeleton";
import { EmptyState } from "@/components/ui/Section";

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const [{ t, locale }, sp] = await Promise.all([getI18n(), searchParams]);
  const spec = typeof sp.specialty === "string" ? (await getSpecialties()).find((s) => s.slug === sp.specialty) : undefined;
  if (spec) return { title: `${pick(locale, spec.name_en, spec.name_ar)} — ${t.nav.dentists}`, description: pick(locale, spec.description_en, spec.description_ar) || undefined };
  return { title: t.nav.dentists, description: t.dentists.heroText };
}

/**
 * Dentists: every product that isn't student-only or a clinic device, in one list. The specialty
 * strip in the hero filters it in place (?specialty=), the arrow
 * on each specialty and the picture row above the list narrow to a type (?category=), like Restorative → Composites.
 */
export default async function DentistsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [sp, { t, locale }] = await Promise.all([searchParams, getI18n()]);
  const specialties = await getSpecialties();
  const spec = typeof sp.specialty === "string" ? specialties.find((s) => s.slug === sp.specialty) ?? null : null;
  const ids = await getDentistProductIds();
  const [tax, banners, settings, facets, specTypes, stats] = await Promise.all([
    getDentistsTaxonomy(spec?.slug ?? null),
    getBanners("dentists_hero"),
    getSettings(),
    browseProducts({ ids, per_page: 1 }),
    getSpecialtyTypes(),
    getTaxonomyCounts(),
  ]);
  const banner = banners[0];
  const backdrop = banner?.image_url || settings.homeHero.dentist_image || "/home/door-dentists.webp";
  const brands = facets.facets.brands.sort((a, b) => b.count - a.count).slice(0, 16)
    .map((b) => ({ id: b.slug, slug: b.slug, name: b.name, logo_url: null, is_featured: false }));

  const tabs = specialties.map((s) => ({
    slug: s.slug, name: pick(locale, s.name_en, s.name_ar), count: tax.specialties[s.slug] ?? 0,
    types: specTypes.filter((x) => x.specialty === s.slug).map((x) => ({ slug: x.slug, name: pick(locale, x.name_en, x.name_ar), count: x.products })),
  }));
  const specName = spec ? pick(locale, spec.name_en, spec.name_ar) : null;

  // the types: top-level categories switched on for Dentists (Admin → Categories), with their sub-categories under the open one
  const cats = tax.categories;
  const active = typeof sp.category === "string" ? cats.find((c) => c.slug === sp.category) ?? null : null;
  const openParent = active?.parent_id ? cats.find((c) => c.id === active.parent_id) ?? null : active;
  const base: Record<string, string> = spec ? { specialty: spec.slug } : {};
  const typeItem = (c: (typeof cats)[number], on: boolean): TypeItem => ({
    label: pick(locale, c.name_en, c.name_ar), href: withParams("/dentists", {}, { ...base, category: c.slug }), count: c.products, active: on,
    image: c.image_url ?? stats.category[c.slug]?.covers[0] ?? null,
  });
  const types: TypeItem[] = [
    { label: specName ? `All ${specName}` : "All products", href: withParams("/dentists", {}, base), active: !active, count: spec ? tax.specialties[spec.slug] ?? 0 : ids.length, all: true },
    ...dentistTypes(cats).map((c) => typeItem(c, openParent?.id === c.id)),
  ];
  const subTypes = openParent ? cats.filter((k) => k.parent_id === openParent.id && k.products > 0).map((k) => typeItem(k, active?.id === k.id)) : [];
  const fixed: BrowseFilters = { ids, ...(spec ? { specialty: spec.slug } : {}), ...(active ? { category: active.slug } : {}) };
  const keep: Record<string, string> = { ...base, ...(active ? { category: active.slug } : {}) };
  const empty = spec && !tax.specialties[spec.slug];
  const heading = active ? pick(locale, active.name_en, active.name_ar) : specName;
  const description = spec && !active ? pick(locale, spec.description_en, spec.description_ar) : null;

  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-navy-deep text-white -mt-16 lg:-mt-[4.75rem]">
        <div aria-hidden className="mm-grid-dark absolute inset-0" />
        {backdrop && (
          <>
            <Image src={backdrop} alt="" fill preload sizes="100vw" className="-z-10 object-cover opacity-90" />
            {/* solid only behind the text at the bottom, so the photo reads clearly above it */}
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#022a52_14%,rgb(2_42_82/0.62)_42%,rgb(2_42_82/0.12)_100%)]" />
            {/* a soft shade on the text side keeps the small line and the title readable */}
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(2_42_82/0.55)_0%,transparent_60%)] rtl:bg-[linear-gradient(-90deg,rgb(2_42_82/0.55)_0%,transparent_60%)]" />
          </>
        )}
        <div aria-hidden className="absolute -right-40 top-10 size-[44rem] rounded-full bg-[radial-gradient(circle,rgb(101_194_199/0.2),transparent_65%)]" />
        <div className="container-x relative flex min-h-[52svh] flex-col justify-end pb-8 pt-28 lg:pb-10 lg:pt-32">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
            <p className="eyebrow animate-rise text-white! [text-shadow:0_1px_8px_rgb(2_42_82/0.6)]">Journey 02 — For dentists</p>
            <p className="hidden max-w-md text-end text-sm leading-relaxed text-white/70 animate-rise [animation-delay:200ms] lg:block">
              {(banner && pick(locale, banner.subtitle_en, banner.subtitle_ar)) || t.dentists.heroText}
            </p>
          </div>
          <h1 className="display mt-3 whitespace-nowrap text-[clamp(4rem,17vw,15rem)] leading-[0.8] tracking-[-0.065em] text-white animate-rise [animation-delay:80ms]">
            <span className="text-teal">D</span>entists
          </h1>
          <div className="mt-7 animate-rise [animation-delay:220ms]">
            <SpecialtyStrip items={tabs} active={spec?.slug ?? null} activeType={openParent?.slug ?? null} allLabel="All" label="Specialties" />
          </div>
        </div>
      </section>

      <section id="browse" aria-labelledby="browse-title" className="container-x scroll-mt-24 py-10 lg:py-14">
        {!empty && <div className="mb-9"><TypeRow items={types} sub={subTypes} label="Types" /></div>}
        <div className="mb-8 border-b border-line pb-5">
          <h2 id="browse-title" className="text-[clamp(1.8rem,3.4vw,2.8rem)] font-semibold leading-[1.02] tracking-[-0.04em] [overflow-wrap:anywhere]">
            {heading ? <>{heading}{active && specName && <span className="text-muted"> · {specName}</span>}</> : (locale === "ar" ? "كل منتجات الأطباء" : "All dentist products")}
          </h2>
          {description && <p className="mt-2 max-w-2xl text-muted">{description}</p>}
        </div>
        {empty ? (
          <EmptyState title={t.dentists.noSpecialtyProducts} text={t.students.noYearProductsHint}>
            <Link href="/dentists" scroll={false} className="btn btn-primary btn-sm">{locale === "ar" ? "كل المنتجات" : "All products"}</Link>
          </EmptyState>
        ) : (
          <Suspense key={JSON.stringify(sp)} fallback={<ListingSkeleton />}>
            <Listing basePath="/dentists" searchParams={sp} fixed={fixed} keep={keep}
              hide={["audience", "year", "specialty", "category"]} t={t} locale={locale} />
          </Suspense>
        )}
      </section>

      <BrandStrip brands={brands} title={t.dentists.featuredBrands} />
      <MotionReady />
    </>
  );
}
