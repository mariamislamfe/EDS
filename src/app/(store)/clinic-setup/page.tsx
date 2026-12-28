import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin } from "lucide-react";
import { browseProducts, getBundles, getCategoryCounts, getClinicReviews, getClinicProductIds, getClinicProjects, getSettings } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { BundleCard } from "@/components/commerce/BundleCard";
import { ClinicReviews } from "@/components/clinic/ClinicReviews";
import { Shelves } from "@/components/commerce/Shelves";
import { SectionJump } from "@/components/catalog/SectionJump";
import { CategoryStrip, stripItems } from "@/components/catalog/CategoryStrip";
import { Listing, type SearchParams, type SideNav } from "@/components/catalog/Listing";
import { ListingSkeleton } from "@/components/catalog/ListingSkeleton";
import { MotionReady } from "@/components/fx/MotionLayer";
import { cn, withParams } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Setup your clinic",
  description: "Everything to equip a dental clinic — chairs, sterilisation, X-ray, handpieces and equipment — plus ready clinic packages.",
};

export default async function ClinicSetupPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [sp, { t, locale }] = await Promise.all([searchParams, getI18n()]);
  const who = typeof sp.for === "string" ? sp.for : undefined;
  const audience = who === "student" || who === "dentist" ? who : undefined;
  const [allBundles, cats, projects, settings, reviews, ids] = await Promise.all([
    getBundles({ kind: "clinic_setup" }), getCategoryCounts(), getClinicProjects().catch(() => []), getSettings(),
    getClinicReviews().catch(() => []), getClinicProductIds(),
  ]);
  const bundles = audience ? allBundles.filter((b) => b.audience === audience || b.audience === "both") : allBundles;
  const backdrop = settings.homeHero.clinic_image || "/home/door-clinic.webp";
  // the strip: the clinic's device sections (Admin → Categories → "Show in Setup your clinic"), shown even before they have products
  const strip = stripItems(cats, locale, (c) => c.in_clinic_setup, true);
  const picked = typeof sp.category === "string" ? sp.category : null;
  const open = picked ? cats.find((c) => c.slug === picked && !c.parent_id) ?? null : null;
  // the landing shows packages, then each section; any filter (or "Browse all") opens the full list
  const listing = sp.view === "all" || ["category", "q", "brand", "min", "max", "stock", "sort", "page"].some((k) => typeof sp[k] === "string");
  const keep: Record<string, string> = { view: "all" };

  // the same list as Dentists: every device, the sections beside it narrow it in place (?category=)
  const side: SideNav = {
    title: "Sections",
    items: [
      { label: "All equipment", href: withParams("/clinic-setup", {}, keep), count: ids.length, active: !open },
      ...strip.filter((c) => c.count > 0).map((c) => ({
        label: c.name, href: withParams("/clinic-setup", {}, { category: c.slug }), count: c.count, active: open?.slug === c.slug,
      })),
    ],
  };

  const sections = listing ? [] : (await Promise.all(strip.filter((c) => c.count > 0).map(async (c) => ({
    id: c.slug, title: c.name, count: c.count, href: withParams("/clinic-setup", {}, { category: c.slug }),
    products: (await browseProducts({ category: c.slug, per_page: 10 })).items,
  }))));

  const tabs = [
    { href: "/clinic-setup#packages", label: "Everyone", on: !audience },
    { href: "/clinic-setup?for=student#packages", label: "Graduating students", on: audience === "student" },
    { href: "/clinic-setup?for=dentist#packages", label: "Dentists", on: audience === "dentist" },
  ];

  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-navy-deep text-white -mt-16 lg:-mt-[4.75rem]">
        <div aria-hidden className="mm-grid-dark absolute inset-0" />
        <Image src={backdrop} alt="" fill preload sizes="100vw" className="-z-10 object-cover opacity-60" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#022a52_12%,rgb(2_42_82/0.7)_45%,rgb(2_42_82/0.25)_100%)]" />
        <div aria-hidden className="absolute -left-40 top-10 size-[40rem] rounded-full bg-[radial-gradient(circle,rgb(101_194_199/0.18),transparent_65%)]" />
        <div className="container-x relative flex min-h-[64svh] flex-col justify-end pb-8 pt-28 lg:pb-10 lg:pt-32">
          <p className="eyebrow animate-rise">Setup your clinic</p>
          <h1 className="display mt-4 max-w-5xl text-[clamp(2.8rem,8vw,7rem)] leading-[0.88] tracking-[-0.055em] text-white animate-rise [animation-delay:80ms]">
            Your clinic, <span className="accent text-teal">ready to open.</span>
          </h1>
          <p className="mt-5 max-w-xl text-white/70 animate-rise [animation-delay:160ms]">
            Chairs, sterilisation, X-ray and every device in between — pick a section, or start from a ready package.
          </p>
          <div className="mt-7 animate-rise [animation-delay:220ms]">
            {listing ? (
              <CategoryStrip basePath="/clinic-setup" items={strip} active={open?.slug ?? null} allLabel="Everything" tone="dark" label="Clinic setup categories"
                href={(slug) => withParams("/clinic-setup", {}, slug ? { category: slug } : keep)} />
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                <SectionJump label="Jump to a section" items={[
                  ...(allBundles.length ? [{ id: "packages", label: "Ready packages", count: allBundles.length }] : []),
                  ...sections.map((x) => ({ id: `shelf-${x.id}`, label: x.title, count: x.count })),
                  ...(reviews.length ? [{ id: "reviews", label: "Dentist reviews" }] : []),
                ]} />
                <Link href="/clinic-setup?view=all" className="btn h-12 bg-white text-navy-deep hover:bg-teal">Browse all categories</Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {listing ? (
      <section id="browse" aria-labelledby="browse-title" className="container-x scroll-mt-24 py-10 lg:py-14">
        <div className="mb-8 border-b border-line pb-5">
          <h2 id="browse-title" className="text-[clamp(1.8rem,3.4vw,2.8rem)] font-semibold leading-[1.02] tracking-[-0.04em] [overflow-wrap:anywhere]">
            {open ? pick(locale, open.name_en, open.name_ar) : "All clinic equipment"}
          </h2>
        </div>
        {(open ? open.products : ids.length) === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-[2rem] bg-aqua p-8 sm:p-10">
            <p className="max-w-xl font-display text-xl font-semibold text-navy">
              {open ? pick(locale, open.name_en, open.name_ar) : "Clinic devices"} are on their way to the store. Send us what you need and we&apos;ll get you a price.
            </p>
            <Link href="/list-check" className="btn btn-primary">Send us your clinic list</Link>
          </div>
        ) : (
          <Suspense key={JSON.stringify(sp)} fallback={<ListingSkeleton />}>
            <Listing basePath="/clinic-setup" searchParams={sp} fixed={open ? { category: open.slug } : { ids, category: undefined }}
              keep={open ? { category: open.slug } : keep} side={side}
              hide={["audience", "year", "specialty", "category"]} t={t} locale={locale} />
          </Suspense>
        )}
      </section>
      ) : (
        <>
          {allBundles.length > 0 && (
          <section id="packages" className="container-x scroll-mt-24 py-14 lg:py-20" aria-labelledby="packages-title">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 id="packages-title" className="display text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]">
                Ready <span className="accent text-teal-strong">packages.</span>
              </h2>
              <ul className="flex flex-wrap gap-2">
                {tabs.map((tab) => (
                  <li key={tab.href}>
                    <Link href={tab.href} scroll={false} aria-current={tab.on ? "page" : undefined}
                      className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors",
                        tab.on ? "border-navy bg-navy text-white" : "border-line text-navy-deep hover:border-navy hover:bg-navy hover:text-white")}>
                      {tab.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            {bundles.length ? (
              <ul className="grid gap-5 lg:grid-cols-2" data-stagger>
                {bundles.map((b) => <li key={b.id}><BundleCard bundle={b} t={t} locale={locale} /></li>)}
              </ul>
            ) : <p className="text-muted">No package for this group yet — see the others under “Everyone”.</p>}
          </section>
          )}
          <Shelves shelves={sections} t={t} locale={locale} label="Clinic sections" strip={false} />
          <div className="container-x flex flex-col items-center gap-4 pb-16 pt-8 text-center">
            <p className="max-w-md text-muted">Looking for something else, or want to compare across sections?</p>
            <Link href="/clinic-setup?view=all" className="btn btn-primary h-12">Browse all categories <span className="opacity-60" dir="ltr">{ids.length}</span></Link>
          </div>
          {projects.length > 0 && <ClinicGallery projects={projects} locale={locale} />}
          <ClinicReviews items={reviews} />
        </>
      )}
      <MotionReady />
    </>
  );
}

/** Photos of clinics EDS has equipped (Admin → Setup your clinic). The first photo leads, larger. */
function ClinicGallery({ projects, locale }: { projects: Awaited<ReturnType<typeof getClinicProjects>>; locale: "en" | "ar" }) {
  return (
    <section className="on-dark bg-navy-deep py-16 text-white lg:py-24" aria-labelledby="clinics-title">
      <div className="container-x">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-3">Clinics we equipped</p>
            <h2 id="clinics-title" className="display text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]">
              Real rooms, <span className="accent text-teal">opened with EDS.</span>
            </h2>
          </div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-white/55" dir="ltr">{projects.length} clinics</p>
        </div>
        <ul className="grid auto-rows-[15rem] gap-3 sm:grid-cols-2 sm:auto-rows-[17rem] lg:grid-cols-4" data-stagger>
          {projects.map((p, i) => {
            const title = pick(locale, p.title_en, p.title_ar);
            const text = pick(locale, p.text_en, p.text_ar);
            return (
              <li key={p.id} className={cn("min-w-0", i === 0 && projects.length > 2 && "sm:col-span-2 sm:row-span-2")}>
                <figure className="group relative isolate size-full overflow-hidden rounded-[1.5rem] bg-abyss ring-1 ring-white/10">
                  <Image src={p.image_url} alt={title} fill loading="lazy"
                    sizes={i === 0 ? "(min-width:1024px) 50vw, (min-width:640px) 100vw, 100vw" : "(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw"}
                    className="-z-10 object-cover transition-transform duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.05]" />
                  <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgb(2_28_56/0.9),rgb(2_28_56/0.15)_55%,transparent)]" />
                  <figcaption className="absolute inset-x-0 bottom-0 p-5">
                    <span className="block text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{title}</span>
                    {p.location && <span className="mt-1 flex items-center gap-1.5 text-sm text-white/70"><MapPin className="size-3.5 text-teal" />{p.location}</span>}
                    {text && <span className="mt-2 line-clamp-2 block text-sm text-white/60">{text}</span>}
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
