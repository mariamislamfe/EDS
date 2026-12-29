import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { WorldLink } from "@/components/fx/Cinematic";
import { DoorChips } from "./DoorChips";

type Img = string | null;

/**
 * Two doors: Students and Dentists. Each door's photo (Admin → Content) fills it
 * as the background. On desktop the hovered door widens smoothly: the copy keeps a
 * fixed width, so nothing re-wraps or slides into anything, and the photo is pinned
 * to the door's far edge, so widening reveals more of it instead of rescaling it.
 * Clinic setup sits below as a wide card with its photo.
 * The whole door is a link (a layer under the copy); the year and category chips
 * on top are links of their own, straight to that year or category.
 */
export function Worlds({ studentImage, dentistImage, clinicImage, years, dentistCats, clinicCount }: {
  studentImage: Img; dentistImage: Img; clinicImage: Img;
  years: { slug: string; number: number; name: string }[];
  dentistCats: { slug: string; name: string }[];
  clinicCount: number;
}) {
  return (
    <section id="worlds" className="container-x scroll-mt-20 py-10 sm:py-14" aria-labelledby="worlds-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 id="worlds-title" className="display text-[clamp(1.9rem,3.6vw,3rem)] leading-[0.95]" data-split>
          <span className="w inline-block overflow-hidden align-bottom"><span className="inline-block">Choose</span></span>{" "}
          <span className="w inline-block overflow-hidden align-bottom"><span className="inline-block">your</span></span>{" "}
          <span className="w inline-block overflow-hidden align-bottom"><span className="inline-block accent text-teal-strong">world.</span></span>
        </h2>
        <p className="max-w-sm text-muted" data-rise>Two stores in one — each built around how you actually work. Step in.</p>
      </div>

      <div className="flex flex-col gap-3 lg:h-[26rem] lg:flex-row" data-stagger>
        {/* students */}
        <div className={door + " bg-aqua"}>
          <WorldLink world="students" href="/students" className={cover} aria-label="Students — shop by academic year" />
          {studentImage && <DoorPhoto src={studentImage} />}
          {/* wash that keeps the copy readable: from below on phones, from the start side on desktop */}
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,#eef7f7_38%,rgb(238_247_247/0.7)_60%,transparent_85%)] lg:bg-[linear-gradient(90deg,#eef7f7_0%,#eef7f7_42%,rgb(238_247_247/0.7)_60%,transparent_82%)]" />
          <Arrow className="bg-navy text-white" />
          <DoorCopy>
            <span className="eyebrow">Journey 01 — Dental students</span>
            <p className="display mt-3 text-[clamp(2.6rem,5vw,4.4rem)] leading-[0.9] tracking-[-0.06em]">Students<span className="text-teal-strong">.</span></p>
            <p className="mt-2 text-sm text-ink/75 sm:text-base">Pick your year, then your subject — every tool on your list, with ready-made kits.</p>
            <DoorChips world="students" tone="light" round
              items={years.map((y) => ({ href: `/students/${y.slug}`, label: `0${y.number}`, title: y.name }))} />
          </DoorCopy>
        </div>

        {/* dentists */}
        <div className={door + " on-dark bg-navy-deep text-white"}>
          <WorldLink world="dentists" href="/dentists" className={cover} aria-label="Dentists — professional supplies" />
          {dentistImage && <DoorPhoto src={dentistImage} />}
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,#022a52_40%,rgb(2_42_82/0.75)_62%,rgb(2_42_82/0.15)_90%)] lg:bg-[linear-gradient(90deg,#022a52_0%,#022a52_28%,rgb(2_42_82/0.8)_48%,rgb(2_42_82/0.1)_80%)]" />
          <Arrow className="bg-teal text-navy-deep" />
          <DoorCopy>
            <span className="eyebrow">Journey 02 — Dentists & clinics</span>
            <p className="display mt-3 text-[clamp(2.6rem,5vw,4.4rem)] leading-[0.9] tracking-[-0.06em] text-white"><span className="text-teal">D</span>entists</p>
            <p className="mt-2 text-sm text-white/75 sm:text-base">Handpieces, endo, composites and equipment — organised by the work you do.</p>
            <DoorChips world="dentists" tone="dark" first={4}
              items={dentistCats.map((c) => ({ href: `/dentists/browse?category=${encodeURIComponent(c.slug)}`, label: c.name }))} />
          </DoorCopy>
        </div>
      </div>

      {/* clinic setup: a wide card, its photo filling the end half */}
      <WorldLink world="clinic" href="/clinic-setup"
        className="group relative mt-3 flex min-h-[17rem] flex-col justify-end overflow-hidden rounded-[1.75rem] border border-line bg-white p-5 transition-colors duration-500 hover:border-navy sm:p-8 lg:min-h-[13rem] lg:justify-center" data-rise>
        {clinicImage && (
          <span aria-hidden className="absolute inset-x-0 top-0 h-40 overflow-hidden lg:inset-y-0 lg:start-auto lg:end-0 lg:h-auto lg:w-[58%]">
            <Image src={clinicImage} alt="" fill sizes="(min-width:1024px) 58vw, 100vw"
              className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
            <span className="absolute inset-0 bg-[linear-gradient(0deg,#fff_0%,rgb(255_255_255/0.4)_35%,transparent_70%)] lg:bg-[linear-gradient(90deg,#fff_0%,rgb(255_255_255/0.55)_22%,transparent_55%)] rtl:lg:bg-[linear-gradient(-90deg,#fff_0%,rgb(255_255_255/0.55)_22%,transparent_55%)]" />
          </span>
        )}
        <span className="relative flex max-w-xl flex-col gap-3">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-teal-strong">New — for dentists</span>
          <span className="display text-[clamp(1.9rem,3.6vw,3rem)] leading-[0.95]">
            Setting up a clinic? <span className="accent text-teal-strong">Start here.</span>
          </span>
          <span className="flex items-center gap-3 text-sm text-muted">
            {clinicCount > 0 ? `${clinicCount} ready packages` : "Chair to bur, room by room"}
            <span className="grid size-11 place-items-center rounded-full bg-navy text-white transition-transform duration-500 group-hover:rotate-45"><ArrowUpRight className="size-5" /></span>
          </span>
        </span>
      </WorldLink>
    </section>
  );
}

// a door: tall card; on desktop it grows/shrinks with flex-grow (one transition, one easing)
const door =
  "group relative isolate flex min-h-[23rem] flex-col justify-end overflow-hidden rounded-[1.75rem] p-5 max-lg:pt-24 sm:min-h-[25rem] sm:p-7 max-lg:sm:pt-28 " +
  "transition-[flex-grow] duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)] " +
  "lg:min-h-0 lg:flex-[1_1_0%] lg:hover:flex-[1.45_1_0%] lg:focus-within:flex-[1.45_1_0%]";
// the door's own link: covers the card, under the copy (which lets clicks through to it)
const cover = "absolute inset-0 z-[1] rounded-[1.75rem]";

/** The door's photo, full-bleed. On desktop it is as wide as the open door and pinned to the far edge. */
function DoorPhoto({ src }: { src: string }) {
  return (
    <span aria-hidden className="absolute inset-x-0 top-0 h-[62%] lg:inset-y-0 lg:start-auto lg:end-0 lg:h-auto lg:w-[44rem] lg:max-w-none">
      <Image src={src} alt="" fill sizes="(min-width:1024px) 704px, 100vw"
        className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
    </span>
  );
}

/** The copy keeps one width on desktop, so it never re-wraps while the door changes size. */
function DoorCopy({ children }: { children: React.ReactNode }) {
  return <div className="pointer-events-none relative z-[2] w-full lg:w-[25rem] lg:shrink-0">{children}</div>;
}

function Arrow({ className }: { className: string }) {
  return (
    <span aria-hidden className={"pointer-events-none absolute end-5 top-5 z-[2] grid size-12 place-items-center rounded-full transition-transform duration-500 group-hover:rotate-45 sm:end-7 sm:top-7 " + className}>
      <ArrowUpRight className="size-5" />
    </span>
  );
}
