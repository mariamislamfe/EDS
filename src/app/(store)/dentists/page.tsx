import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { browseProducts, getBanners, getBundles, getCategories, getSettings, getShowcase, getSpecialties, getTaxonomyCounts } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import type { CatalogProduct } from "@/lib/types";
import { BrandStrip } from "@/components/home/Sections";
import { Shelves, type Shelf } from "@/components/commerce/Shelves";
import { WorldLink } from "@/components/fx/Cinematic";
import { MotionReady } from "@/components/fx/MotionLayer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.nav.dentists, description: t.dentists.heroText };
}

// clinic items first: products marked for students only go to the back of a shelf
const forDentists = (list: CatalogProduct[]) => [...list.filter((p) => p.audience !== "student"), ...list.filter((p) => p.audience === "student")];

export default async function DentistsPage() {
  const { t, locale } = await getI18n();
  const [specialties, categories, stats, facets, banners, clinic, settings, curated] = await Promise.all([
    getSpecialties(), getCategories(), getTaxonomyCounts(),
    browseProducts({ per_page: 1 }),
    getBanners("dentists_hero"),
    getBundles({ kind: "clinic_setup", audience: "dentist" }),
    getSettings(),
    getShowcase("dentists").catch(() => []),
  ]);
  const banner = banners[0];
  const page = settings.dentistsPage;
  const clinicImage = page.clinic_image || settings.homeHero.clinic_image || "/home/door-clinic.webp";
  // the headline's last word is the teal accent
  const title = pick(locale, page.clinic_title_en, page.clinic_title_ar) || page.clinic_title_en;
  const cut = title.trimEnd().lastIndexOf(" ");
  const clinicTitle = cut > 0 ? { head: title.slice(0, cut + 1), last: title.slice(cut + 1) } : { head: "", last: title };
  const backdrop = banner?.image_url || settings.homeHero.dentist_image || "/home/door-dentists.webp";
  const brands = facets.facets.brands.sort((a, b) => b.count - a.count).slice(0, 16)
    .map((b) => ({ id: b.slug, slug: b.slug, name: b.name, logo_url: null, is_featured: false }));

  // shelves: the sections built in the dashboard, or else every category with its best sellers
  let shelves: Shelf[];
  if (curated.length) {
    shelves = curated.map((s) => ({ id: s.id, title: pick(locale, s.title_en, s.title_ar), products: s.products }));
  } else {
    const cats = categories
      .filter((c) => !c.parent_id && (stats.category[c.slug]?.count ?? 0) > 0)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const lists = await Promise.all(cats.map((c) => browseProducts({ category: c.slug, sort: "best", per_page: 12 })));
    shelves = cats.map((c, i) => ({
      id: c.slug, title: pick(locale, c.name_en, c.name_ar), href: `/categories/${c.slug}`,
      count: stats.category[c.slug]?.count ?? 0, products: forDentists(lists[i].items).slice(0, 8),
    }));
  }

  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-navy-deep text-white">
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
        <div className="container-x relative flex min-h-[calc(80svh-4.75rem)] flex-col justify-end pb-12 pt-16 lg:pb-16">
          <p className="eyebrow animate-rise text-white! [text-shadow:0_1px_8px_rgb(2_42_82/0.6)]">Journey 02 — For dentists & clinics</p>
          <h1 className="display mt-4 whitespace-nowrap text-[clamp(4.4rem,19vw,17rem)] leading-[0.8] tracking-[-0.065em] text-white animate-rise [animation-delay:80ms]">
            <span className="text-teal">D</span>entists
          </h1>
          <div className="mt-10 grid gap-8 border-t border-white/15 pt-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <div className="animate-rise [animation-delay:200ms]">
              {banner && pick(locale, banner.title_en, banner.title_ar) && <p className="display mb-3 text-[clamp(1.5rem,2.6vw,2.2rem)] leading-tight text-white">{pick(locale, banner.title_en, banner.title_ar)}</p>}
              <p className="max-w-xl text-lg leading-relaxed text-white/75">{(banner && pick(locale, banner.subtitle_en, banner.subtitle_ar)) || t.dentists.heroText}</p>
            </div>
            <ul className="flex flex-wrap gap-2 animate-rise [animation-delay:300ms] lg:justify-end">
              {specialties.map((s) => (
                <li key={s.id}>
                  <Link href={`/dentists/${s.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-sm text-white/85 transition-colors hover:border-teal hover:text-teal">
                    {pick(locale, s.name_en, s.name_ar)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {page.clinic_enabled && (
        <section className="container-x pt-10 lg:pt-14">
          <WorldLink world="clinic" href="/clinic-setup?for=dentist"
            className="group relative isolate flex min-h-[22rem] flex-col justify-end overflow-hidden rounded-[2.5rem] border border-line bg-aqua p-7 sm:p-12 lg:min-h-[24rem] lg:justify-center">
            <div aria-hidden className="mm-grid absolute inset-0 -z-20" />
            {clinicImage && (
              <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-52 overflow-hidden sm:h-60 lg:inset-y-0 lg:start-auto lg:end-0 lg:h-auto lg:w-[55%]">
                <Image src={clinicImage} alt="" fill sizes="(min-width:1024px) 55vw, 100vw"
                  className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
                <span className="absolute inset-0 bg-[linear-gradient(0deg,#eef7f7_0%,rgb(238_247_247/0.35)_40%,transparent_70%)] lg:bg-[linear-gradient(90deg,#eef7f7_0%,rgb(238_247_247/0.5)_20%,transparent_50%)] rtl:lg:bg-[linear-gradient(-90deg,#eef7f7_0%,rgb(238_247_247/0.5)_20%,transparent_50%)]" />
              </span>
            )}
            <div className="relative max-w-xl">
              <p className="eyebrow">{pick(locale, page.clinic_eyebrow_en, page.clinic_eyebrow_ar)}</p>
              <p className="display mt-4 text-[clamp(2.2rem,5vw,4.4rem)] leading-[0.92]">
                {clinicTitle.head}<span className="accent text-teal-strong">{clinicTitle.last}</span>
              </p>
              <p className="mt-4 max-w-lg text-muted">{pick(locale, page.clinic_text_en, page.clinic_text_ar)}</p>
              <span className="mt-7 inline-flex items-center gap-3 text-lg font-medium text-navy">
                Clinic setup{clinic.length ? <span className="text-sm font-normal text-muted">· {clinic.length} ready packages</span> : null}
                <span className="grid size-12 place-items-center rounded-full bg-navy text-white transition-transform duration-500 group-hover:rotate-45"><ArrowUpRight className="size-5" /></span>
              </span>
            </div>
          </WorldLink>
        </section>
      )}

      <Shelves collapsible={page.collapse_categories} shelves={shelves} t={t} locale={locale} label="Categories"
        title={<h2 className="display text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]">Shop by <span className="accent text-teal-strong">category.</span></h2>} />


      <BrandStrip brands={brands} title={t.dentists.featuredBrands} />
      <MotionReady />
    </>
  );
}
