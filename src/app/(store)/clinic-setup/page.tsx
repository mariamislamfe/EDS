import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { browseProducts, getBundles, getCategoryCounts, getClinicFeedback, getClinicProjects, getSettings } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { BundleCard } from "@/components/commerce/BundleCard";
import { Shelves } from "@/components/commerce/Shelves";
import { FeedbackWall } from "@/components/home/Sections";
import { CategoryBrowse, CategoryStrip, stripItems } from "@/components/catalog/CategoryStrip";
import type { SearchParams } from "@/components/catalog/Listing";
import { MotionReady } from "@/components/fx/MotionLayer";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Setup your clinic",
  description: "Everything to equip a dental clinic — chairs, sterilisation, X-ray, handpieces and equipment — plus ready clinic packages.",
};

export default async function ClinicSetupPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [sp, { t, locale }] = await Promise.all([searchParams, getI18n()]);
  const who = typeof sp.for === "string" ? sp.for : undefined;
  const audience = who === "student" || who === "dentist" ? who : undefined;
  const [bundles, cats, projects, settings, feedback] = await Promise.all([
    getBundles({ kind: "clinic_setup", audience }), getCategoryCounts(), getClinicProjects().catch(() => []), getSettings(),
    getClinicFeedback().catch(() => []),
  ]);
  const backdrop = settings.homeHero.clinic_image || "/home/door-clinic.webp";
  // the strip: the clinic's device sections (Admin → Categories → "Show in Setup your clinic"), shown even before they have products
  const strip = stripItems(cats, locale, (c) => c.in_clinic_setup, true);
  const picked = typeof sp.category === "string" ? sp.category : null;
  const open = picked ? cats.find((c) => c.slug === picked && !c.parent_id) ?? null : null;
  const keep: Record<string, string> = audience ? { for: audience } : {};

  const stocked = strip.filter((c) => c.count > 0);
  const lists = open ? [] : await Promise.all(stocked.map((c) => browseProducts({ category: c.slug, sort: "best", per_page: 8 })));
  const shelves = stocked.map((c, i) => ({
    id: c.slug, title: c.name, href: `/clinic-setup?category=${encodeURIComponent(c.slug)}`, count: c.count, products: lists[i]?.items ?? [],
  }));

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
            <CategoryStrip basePath="/clinic-setup" items={strip} active={open?.slug ?? null} allLabel="Everything" tone="dark" keep={keep} label="Clinic setup categories" />
          </div>
        </div>
      </section>

      {open && (
        <CategoryBrowse basePath="/clinic-setup" searchParams={sp} cats={cats} category={open} keep={keep} hide={["audience", "year"]} t={t} locale={locale}
          empty={
            <div className="flex flex-wrap items-center justify-between gap-6 rounded-[2rem] bg-aqua p-8 sm:p-10">
              <p className="max-w-xl font-display text-xl font-semibold text-navy">
                {pick(locale, open.name_en, open.name_ar)} are on their way to the store. Send us what you need and we&apos;ll get you a price.
              </p>
              <Link href="/list-check" className="btn btn-primary">Send us your clinic list</Link>
            </div>
          } />
      )}

      {!open && (
        <>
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
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-6 rounded-[2rem] bg-aqua p-8 sm:p-10">
                <p className="max-w-xl font-display text-xl font-semibold text-navy">
                  Packages are being prepared. Tell us your room and budget — we&apos;ll put a clinic list together for you.
                </p>
                <Link href="/list-check" className="btn btn-primary">Check a clinic list</Link>
              </div>
            )}
          </section>

          {shelves.length === 0 && strip.length > 0 && (
            <section className="container-x pb-14 lg:pb-20" aria-labelledby="sections-title">
              <h2 id="sections-title" className="display mb-8 text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]">
                Equip it <span className="accent text-teal-strong">section by section.</span>
              </h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-stagger>
                {strip.map((c, i) => (
                  <li key={c.slug}>
                    <Link href={`/clinic-setup?category=${encodeURIComponent(c.slug)}`}
                      className="group flex h-full min-h-32 flex-col justify-between rounded-[1.5rem] border border-line bg-white p-5 transition-[border-color,transform] duration-500 hover:-translate-y-1 hover:border-navy/40">
                      <span className="font-mono text-xs text-teal-strong" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                      <span>
                        <span className="block font-display text-lg font-semibold leading-tight text-navy-deep [overflow-wrap:anywhere]">{c.name}</span>
                        <span className="mt-1 block text-xs text-muted">{c.count ? <><span dir="ltr">{c.count}</span> products</> : "Coming soon"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {shelves.length > 0 && <Shelves collapsible shelves={shelves} t={t} locale={locale} label="Clinic sections"
            title={<h2 className="display text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]">Equip it <span className="accent text-teal-strong">section by section.</span></h2>} />}

          {projects.length > 0 && <ClinicGallery projects={projects} locale={locale} />}
          <FeedbackWall items={feedback} eyebrow="From the clinics we equipped" />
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
