import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleDollarSign, Headset, HeartHandshake, Play, ShieldCheck, Sparkles, Star } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { pick, type Locale } from "@/lib/i18n";
import { cn, discountPercent } from "@/lib/utils";
import { Price } from "@/components/commerce/Price";
import { CardActions } from "@/components/commerce/CardActions";
import { WorldLink } from "@/components/fx/Cinematic";
import { HeroSlides, type HeroSlide } from "./HeroSlides";

/*
 * The homepage, built to the EDS design: a pale blue-white page, navy type with
 * a blue accent, soft glassy cards. The photos are in /public/home/landing.
 */

const navy = "text-[#022a52]";
const heading = cn("font-sans font-semibold tracking-[-0.03em]", navy);
const h2 = cn(heading, "text-[clamp(1.6rem,2.6vw,2.15rem)] leading-[1.12]");
const glass = "ring-1 ring-[#022a52]/[0.06] shadow-[0_24px_48px_-36px_rgb(2_42_82/0.45)]";

function Arrow({ className }: { className?: string }) {
  return <ArrowRight className={cn("size-4 rtl:-scale-x-100", className)} strokeWidth={2} />;
}

function HeadLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("group inline-flex min-h-11 items-center gap-2 text-[0.9rem] font-semibold", navy)}>
      {children} <Arrow className="transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

/* ---------------- hero ---------------- */

export function LandingHero({ title, subtitle, slides, videoUrl }: { title: string; subtitle: string; slides: HeroSlide[]; videoUrl: string }) {
  // "Precision Starts Here." → "Precision" / "Starts Here." with the last word in blue
  const words = title.trim().split(/\s+/);
  const last = words.pop() ?? "";
  const first = words.shift() ?? "";
  const middle = words.join(" ");
  const dot = last.endsWith(".");
  return (
    <section className="relative isolate flex flex-col overflow-hidden bg-[linear-gradient(180deg,#fdfeff_0%,#f1f7f8_55%,#f6fafa_100%)]">
      {/* the photo: under the text on phones, filling the end half on wide screens */}
      <div className="relative order-last h-[19rem] sm:h-[26rem] lg:absolute lg:inset-y-0 lg:end-0 lg:h-auto lg:w-[58%]">
        <HeroSlides slides={slides} />
      </div>
      <div className="container-x relative w-full pb-6 pt-9 lg:flex lg:min-h-[min(46rem,calc(100svh-7rem))] lg:items-center lg:py-20">
        <div className="max-w-xl">
          <p className={cn("inline-flex min-h-8 items-center gap-2 rounded-full bg-white px-3.5 text-[0.82rem] font-medium shadow-[0_6px_18px_-10px_rgb(2_42_82/0.35)]", navy)}>
            <span className="grid size-4 place-items-center rounded-full bg-[#17777c]/15"><span className="size-1.5 rounded-full bg-[#17777c]" /></span>
            Your Trusted Dental Partner
          </p>
          <h1 className={cn(heading, "mt-6 text-[clamp(2.9rem,6.2vw,5.4rem)] leading-[1.02] tracking-[-0.04em]")}>
            {first}{middle ? <><br />{middle} </> : " "}<span className="text-[#1a8f95]">{dot ? last.slice(0, -1) : last}</span>{dot && "."}
          </h1>
          <p className="mt-6 max-w-[26rem] text-[clamp(1.1rem,1.6vw,1.35rem)] leading-[1.45] text-[#0c2442]">{subtitle}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <Link href="/shop" className="group inline-flex min-h-[3.4rem] items-center gap-2.5 rounded-full bg-[#022a52] px-7 text-[0.95rem] font-semibold text-white shadow-[0_16px_30px_-16px_rgb(2_42_82/0.9)] transition-colors hover:bg-navy">
              Explore Our Store <Arrow className="transition-transform group-hover:translate-x-1" />
            </Link>
            <a href={videoUrl} target={videoUrl.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer"
              className={cn("group inline-flex min-h-12 items-center gap-3 text-[0.92rem] font-medium", navy)}>
              <span className="grid size-[3.1rem] place-items-center rounded-full bg-[#e2f2f3] ring-1 ring-[#022a52]/15 transition-transform group-hover:scale-105">
                <Play className="ms-0.5 size-4 fill-current" />
              </span>
              Watch Video
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- choose your journey ---------------- */

export type Journey = { world: "students" | "dentists" | "clinic"; href: string; title: string; tagline: string; image: string };

export function Journeys({ items }: { items: Journey[] }) {
  return (
    <section className="container-x relative z-10 py-12 lg:py-14" aria-labelledby="journey-title">
      <div className="grid gap-7 lg:grid-cols-[14rem_1fr] lg:items-center lg:gap-12">
        <div>
          <h2 id="journey-title" className={h2}>Choose Your<br className="max-lg:hidden" /> Journey</h2>
          <p className="mt-3 max-w-[12rem] text-[0.95rem] leading-snug text-[#5a6b7d]">Tailored experiences for every need.</p>
        </div>
        <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
          {items.map((j) => (
            <li key={j.href} className="w-[76%] shrink-0 snap-start sm:w-auto">
              <WorldLink world={j.world} href={j.href}
                className={cn("group relative isolate flex aspect-[5/6] flex-col justify-end overflow-hidden rounded-[1.4rem] bg-[#f0f7f8] p-5 transition-transform duration-500 ease-[var(--ease-out-soft)] hover:-translate-y-1 lg:p-6", glass)}>
                <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[74%] overflow-hidden">
                  <Image src={j.image} alt="" fill loading="lazy" sizes="(min-width:1024px) 24vw, (min-width:640px) 33vw, 76vw"
                    className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.05]" />
                </span>
                <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#f0f7f8_28%,rgb(240_247_248/0.85)_42%,transparent_70%)]" />
                <span className={cn(heading, "text-[clamp(1.2rem,1.7vw,1.5rem)] leading-[1.15]")}>For<br />{j.title}</span>
                <span className="mt-3 flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-1.5 text-[0.78rem] text-[#3d5166]">
                    <span className="truncate">{j.tagline}</span> <Arrow className="size-3.5 shrink-0" />
                  </span>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#022a52] text-white transition-transform duration-500 group-hover:-rotate-45">
                    <Arrow />
                  </span>
                </span>
              </WorldLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- shop by category ---------------- */

export type CategoryTile = { href: string; title: string; image: string };

export function CategoryTiles({ items }: { items: CategoryTile[] }) {
  return (
    <section className="container-x py-10 lg:py-12" aria-labelledby="cats-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="cats-title" className={h2}>Shop by Category</h2>
          <p className="mt-1 text-[0.95rem] text-[#5a6b7d]">Find exactly what you need</p>
        </div>
        <HeadLink href="/shop">View All Categories</HeadLink>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
        {items.map((c) => (
          <li key={c.title} className="w-[40%] shrink-0 snap-start sm:w-[26%] lg:w-auto">
            <Link href={c.href} className={cn("group flex h-full flex-col overflow-hidden rounded-[1.1rem] bg-[#eef6f7] transition-transform duration-500 ease-[var(--ease-out-soft)] hover:-translate-y-1", glass)}>
              <span className="relative block aspect-[8/7] overflow-hidden">
                <Image src={c.image} alt="" fill loading="lazy" sizes="(min-width:1024px) 15vw, (min-width:640px) 26vw, 40vw"
                  className="object-cover transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-110" />
              </span>
              <span className="flex flex-1 items-end justify-between gap-2 px-3.5 pb-3.5 pt-3">
                <span className={cn("min-w-0 text-[0.86rem] font-medium leading-[1.25] [overflow-wrap:break-word]", navy)}>{c.title}</span>
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-white shadow-[0_4px_12px_-6px_rgb(2_42_82/0.4)] transition-colors group-hover:bg-[#022a52] group-hover:text-white", navy)}>
                  <Arrow className="size-3.5" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- offer banner ---------------- */

export function OfferBanner({ title, subtitle, cta, href, image }: { title: string; subtitle: string; cta: string; href: string; image: string }) {
  return (
    <section className="container-x py-6 lg:py-8">
      <div className="on-dark relative isolate overflow-hidden rounded-[1.4rem] bg-[linear-gradient(100deg,#021c38_0%,#043d74_55%,#0e5d70_100%)] text-white shadow-[0_30px_60px_-40px_rgb(2_28_56/0.9)]">
        <div aria-hidden className="offer-photo absolute inset-y-0 end-0 -z-10 w-full sm:w-[50%]">
          <Image src={image} alt="" fill loading="lazy" sizes="(min-width:640px) 50vw, 100vw" className="object-cover object-[50%_18%]" />
        </div>
        <div className="relative max-w-lg px-7 py-10 sm:px-12 sm:py-12">
          <p className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#17777c] px-3 text-[0.78rem] font-medium">
            <Sparkles className="size-3.5" /> Special Offers
          </p>
          <h2 className="mt-5 font-sans text-[clamp(2.3rem,5vw,3.9rem)] font-semibold leading-[1] tracking-[-0.035em] text-white">{title}</h2>
          <p className="mt-2 text-[clamp(1.2rem,2.2vw,1.75rem)] text-[#c9ecee]">{subtitle}</p>
          <Link href={href} className={cn("group mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[0.92rem] font-semibold transition-colors hover:bg-[#e2f2f3]", navy)}>
            {cta} <Arrow className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------------- best sellers ---------------- */

function SellerCard({ p, locale, from }: { p: CatalogProduct; locale: Locale; from: string }) {
  const name = pick(locale, p.name_en, p.name_ar);
  const pct = discountPercent(p.price, p.compare_at_price);
  const href = `/products/${encodeURIComponent(p.slug)}`;
  return (
    <article className={cn("group relative flex h-full flex-col rounded-[1.2rem] bg-white p-3 transition-shadow duration-500 hover:shadow-[0_28px_50px_-30px_rgb(2_42_82/0.55)] sm:p-4", glass)}>
      <Link href={href} prefetch={false} className="absolute inset-0 z-0 rounded-[1.2rem]" aria-label={name} tabIndex={-1} />
      <span className="pointer-events-none relative block aspect-[4/3] overflow-hidden rounded-xl">
        {p.image_url ? (
          <Image src={p.image_url} alt="" fill loading="lazy" sizes="(min-width:1024px) 22vw, 46vw"
            className="cutout object-contain p-2 transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-105" />
        ) : (
          <span className="grid h-full place-items-center"><Image src="/brand/eds-mark.png" alt="" width={44} height={44} className="opacity-25 grayscale" /></span>
        )}
        {pct > 0 && (
          <span className="absolute end-1 top-1 rounded-full bg-[#022a52] px-2 py-0.5 text-[0.7rem] font-semibold tabular-nums text-white" dir="ltr">-{pct}%</span>
        )}
      </span>
      <h3 className={cn("mt-3 line-clamp-2 text-[0.92rem] font-medium leading-snug", navy)}>
        <Link href={href} prefetch={false} className="relative z-10">{name}</Link>
      </h3>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <Price price={p.price} compare={p.compare_at_price} locale={locale} size="sm" fromLabel={p.has_variants ? from : undefined} />
        <CardActions product={p} variant="cart" />
      </div>
    </article>
  );
}

export function BestSellers({ products, locale, from }: { products: CatalogProduct[]; locale: Locale; from: string }) {
  if (!products.length) return null;
  return (
    <section className="container-x py-10 lg:py-12" aria-labelledby="best-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="best-title" className={h2}>Best Sellers</h2>
          <p className="mt-1 text-[0.95rem] text-[#5a6b7d]">Most trusted. Most purchased.</p>
        </div>
        <HeadLink href="/shop?sort=best">View All</HeadLink>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {products.slice(0, 4).map((p) => <li key={p.id}><SellerCard p={p} locale={locale} from={from} /></li>)}
      </ul>
    </section>
  );
}

/* ---------------- why EDS ---------------- */

const WHY = [
  { icon: ShieldCheck, label: "Authentic Products" },
  { icon: CircleDollarSign, label: "Competitive Prices" },
  { icon: Headset, label: "Expert Support" },
  { icon: HeartHandshake, label: "Nationwide Branches" },
];

export function WhyEds() {
  return (
    <section className="container-x py-6 lg:py-8" aria-labelledby="why-title">
      <div className="relative isolate overflow-hidden rounded-[1.4rem] bg-[linear-gradient(100deg,#f3f9f9_0%,#e2f1f2_100%)] ring-1 ring-[#022a52]/[0.06]">
        <div aria-hidden className="why-photo absolute inset-y-0 end-0 -z-10 hidden w-[22%] sm:block">
          <Image src="/home/landing/why-tooth-hd.webp" alt="" fill loading="lazy" sizes="22vw" className="object-cover object-[40%_20%]" />
        </div>
        <div className="grid items-center gap-7 p-7 sm:grid-cols-[13rem_1fr] sm:p-9 sm:pe-[24%] lg:grid-cols-[15rem_1fr] lg:gap-10">
          <div>
            <h2 id="why-title" className={h2}>Why EDS?</h2>
            <p className="mt-2 text-[0.95rem] leading-snug text-[#5a6b7d]">More than a store.<br />A trusted partner.</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
            {WHY.map(({ icon: Icon, label }) => (
              <li key={label} className="flex flex-col items-center gap-2.5 text-center">
                <span className={cn("grid size-[3.2rem] place-items-center rounded-full bg-white/80 ring-1 ring-[#022a52]/25", navy)}>
                  <Icon className="size-[1.35rem]" strokeWidth={1.5} />
                </span>
                <span className={cn("max-w-[7rem] text-[0.82rem] font-medium leading-tight", navy)}>{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------------- reviews ---------------- */

export type HomeReview = { id: string; quote: string; author: string; role: string | null; rating: number | null };

export function Reviews({ items }: { items: HomeReview[] }) {
  if (!items.length) return null;
  return (
    <section className="container-x py-12 lg:py-16" aria-labelledby="reviews-title">
      <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-0">
        <div className="lg:border-e lg:border-[#022a52]/10 lg:pe-10">
          <h2 id="reviews-title" className={h2}>Trusted by<br className="max-lg:hidden" /> Thousands</h2>
          <p className="mt-2 text-[0.95rem] text-[#5a6b7d]">Real experiences. Real trust.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:ps-10">
          {items.slice(0, 2).map((r) => (
            <li key={r.id}>
              <figure className="flex h-full flex-col rounded-[1.2rem] bg-[#f4f9f9] p-6 ring-1 ring-[#022a52]/[0.05]">
                {/* stars only for a real rating (a product review), never made up */}
                {r.rating != null && (
                  <span className="mb-3 flex gap-0.5" role="img" aria-label={`${r.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, k) => (
                      <Star key={k} className={cn("size-4", r.rating! - k >= 0.5 ? "fill-[#f5ad30] text-[#f5ad30]" : "text-[#022a52]/20")} />
                    ))}
                  </span>
                )}
                <blockquote className={cn("flex-1 text-[1.05rem] font-semibold leading-snug [overflow-wrap:anywhere]", navy)}>
                  <span className="line-clamp-4">“{r.quote}”</span>
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#022a52] text-sm font-semibold text-white">{r.author.trim().charAt(0).toUpperCase() || "E"}</span>
                  <span className="min-w-0">
                    <span className={cn("block truncate text-[0.82rem] font-semibold", navy)}>{r.author}</span>
                    {r.role && <span className="block truncate text-xs text-[#5a6b7d]">{r.role}</span>}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
