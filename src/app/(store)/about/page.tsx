import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { browseProducts, getCategories, getGovernorates, getSettings, getYears } from "@/lib/catalog";
import { InstrumentStage } from "@/components/three/InstrumentStage";
import { Words } from "@/components/fx/Words";
import { WorldLink } from "@/components/fx/Cinematic";
import { ContactBlock } from "@/components/home/Sections";
import { getI18n } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "About",
  description: "Al Esraa Dental Store (EDS) supplies dental students and dentists across Egypt with instruments, materials and equipment.",
};

const CHAPTERS = [
  { k: "01", kicker: "The counter", title: "It started with tomorrow's practical.", text: "Al Esraa Dental Store began as a counter for dental students who needed the right instrument before the next morning's lab — and someone who knew which one." },
  { k: "02", kicker: "The lists", title: "Five years. Five lists.", text: "We organised the store the way faculties teach: every academic year has its own categories, kits and checklist, so students buy exactly what each course asks for." },
  { k: "03", kicker: "The clinics", title: "Then the students graduated.", text: "The same students opened clinics. Today we equip them too — handpieces, endo, materials, chairs and sterilisation, delivered to every governorate." },
];

const PRINCIPLES = [
  { k: "01", title: "Precision first", text: "We stock instruments that hold an edge and a tolerance — the tools you would choose for your own hands." },
  { k: "02", title: "Organised by how you learn", text: "Every academic year has its own list. Students buy exactly what each practical asks for, nothing more." },
  { k: "03", title: "Honest stock, honest prices", text: "What you see on the site is what is on our shelves, priced the same online and in store." },
  { k: "04", title: "Delivered across Egypt", text: "From Cairo to Aswan, orders are packed carefully and shipped to every governorate." },
];

/**
 * About, told like a film: a full-screen title scene over the store's photo
 * (words rise out of a blur, the scene sinks away on scroll), three chapters,
 * a dark set with floating 3D instruments for what we stand for, then the doors.
 * CSS-only motion; the 3D loads only on capable desktops, near the viewport.
 */
export default async function AboutPage() {
  const [{ t }, settings, years, categories, facets, governorates] = await Promise.all([
    getI18n(), getSettings(), getYears(), getCategories(), browseProducts({ per_page: 1 }), getGovernorates().catch(() => []),
  ]);
  const hh = settings.homeHero;
  const scene = hh.clinic_image || "/home/door-clinic.webp";
  const band = hh.student_image || "/home/door-students.webp";
  const stats = [
    { n: `${facets.total}+`, l: "products on our shelves" },
    { n: String(facets.facets.brands.length), l: "brands we trust" },
    { n: String(years.length || 5), l: "academic years, each with its list" },
    { n: String(governorates.length || 27), l: "governorates we deliver to" },
  ];
  const headline = ["Built", "for", "the", "hands"];

  return (
    <>
      {/* ---------- title scene ---------- */}
      <section aria-labelledby="about-title" className="on-dark relative isolate -mt-16 flex h-[100svh] min-h-[36rem] flex-col text-white lg:-mt-[4.75rem] lg:min-h-[40rem]">
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden bg-abyss">
          <div className="hero-bg absolute inset-0">
            <Image src={scene} alt="" fill preload sizes="100vw" quality={70} className="object-cover opacity-60 mix-blend-luminosity" />
          </div>
          <div className="absolute inset-0 bg-[radial-gradient(55%_60%_at_80%_25%,rgb(101_194_199/0.32),transparent_70%)] mix-blend-screen" />
          <div className="absolute inset-0 bg-[radial-gradient(45%_45%_at_12%_85%,rgb(4_61_116/0.85),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(120%_85%_at_50%_42%,transparent_30%,rgb(2_28_56/0.92)_90%)]" />
          <div className="mm-grid-dark absolute inset-0 opacity-60" />
          <div className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(180deg,rgb(2_28_56/0.75),transparent)]" />
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-[linear-gradient(0deg,rgb(2_28_56),rgb(2_28_56/0.5)_50%,transparent)]" />
        </div>

        <div className="hero-copy container-x flex min-h-0 flex-1 flex-col items-center justify-center pt-[calc(4rem+2svh)] text-center lg:pt-[calc(4.75rem+1svh)]">
          <p className="hero-in inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/[0.09] py-2 pe-5 ps-3.5 text-[clamp(0.9rem,2svh,1.05rem)] font-medium tracking-[-0.01em] backdrop-blur-md">
            <span className="relative grid size-3 place-items-center" aria-hidden>
              <span className="absolute inset-0 animate-ping rounded-full bg-teal/70 [animation-duration:2.2s]" />
              <span className="relative size-2.5 rounded-full bg-teal" />
            </span>
            About Al Esraa Dental Store
          </p>
          <h1 id="about-title" className="mt-[2.4svh] max-w-5xl text-[clamp(2.6rem,min(8.6vw,11.5svh),7.6rem)] font-semibold leading-[0.92] tracking-[-0.055em] text-white">
            <span className="block">
              {headline.map((w, k) => <span key={k} className="hero-word inline-block" style={{ ["--i" as string]: k }}>{w}&nbsp;</span>)}
            </span>
            <span className="hero-word accent block tracking-[-0.03em] text-teal" style={{ ["--i" as string]: headline.length }}>that build smiles.</span>
          </h1>
          <p className="hero-in hero-in-2 mx-auto mt-[2svh] max-w-xl text-[clamp(0.95rem,2svh,1.1rem)] leading-relaxed text-white/70">
            From a counter for dental students to the store that equips their clinics — the same care for every detail.
          </p>
          <a href="#story" className="hero-in hero-in-3 mt-[3.5svh] inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 bg-white/[0.08] px-6 text-sm font-medium backdrop-blur-md transition-colors hover:bg-white hover:text-navy-deep">
            Our story <ArrowDown className="size-4" />
          </a>
        </div>

        <div className="hero-in hero-in-3 container-x pb-6 sm:pb-[max(1rem,3svh)]">
          <dl className="mx-auto grid max-w-4xl grid-cols-2 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05] backdrop-blur-md sm:grid-cols-4 sm:rounded-full">
            {stats.map((s) => (
              <div key={s.l} className="flex flex-col items-center gap-0.5 px-3 py-3 text-center">
                <dt className="sr-only">{s.l}</dt>
                <dd className="text-[clamp(1.2rem,2.6svh,1.6rem)] font-semibold tracking-[-0.04em]" dir="ltr">{s.n}</dd>
                <dd className="text-[0.72rem] leading-tight text-white/60">{s.l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------- three chapters ---------- */}
      <section id="story" className="on-dark relative isolate scroll-mt-0 overflow-hidden bg-abyss py-24 text-white lg:py-36" aria-label="Our story">
        <div aria-hidden className="mm-grid-dark absolute inset-0 -z-10" />
        <div aria-hidden className="absolute -end-40 top-1/3 -z-10 size-[40rem] rounded-full bg-[radial-gradient(circle,rgb(101_194_199/0.14),transparent_65%)]" />
        <div className="container-x">
          <ol className="relative grid gap-20 border-s border-white/10 ps-6 sm:ps-12 lg:gap-28">
            {CHAPTERS.map((c) => (
              <li key={c.k} className="relative grid gap-6 lg:grid-cols-[12rem_1fr] lg:gap-14">
                <span aria-hidden className="absolute -start-[calc(1.5rem+5px)] top-2 size-2.5 rounded-full bg-teal shadow-[0_0_0_6px_rgb(101_194_199/0.15)] sm:-start-[calc(3rem+5px)]" />
                <div data-rise>
                  <p className="font-mono text-xs text-teal" dir="ltr">{c.k}</p>
                  <p className="mt-2 text-sm font-medium uppercase tracking-[0.14em] text-white/55">{c.kicker}</p>
                </div>
                <div>
                  <h2 className="display max-w-4xl text-[clamp(2.2rem,5.6vw,5.2rem)] leading-[0.95] text-white" data-split>
                    <Words text={c.title} />
                  </h2>
                  <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/65" data-rise="0.15">{c.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- photo band ---------- */}
      <section aria-hidden className="relative isolate flex h-[70svh] min-h-[24rem] items-end overflow-hidden bg-navy-deep">
        <Image src={band} alt="" fill sizes="100vw" loading="lazy" className="-z-10 object-cover opacity-80" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#022a52_8%,rgb(2_42_82/0.35)_55%,rgb(2_28_56/0.6))]" />
        <div className="container-x pb-12 lg:pb-16">
          <p className="display max-w-5xl text-[clamp(2.4rem,7vw,6.4rem)] leading-[0.9] text-white" data-split>
            <Words text="Precision" accent="starts here." accentClass="accent text-teal" />
          </p>
        </div>
      </section>

      {/* ---------- what we stand for, with floating instruments ---------- */}
      <section className="on-dark relative isolate overflow-hidden bg-navy-deep py-24 text-white lg:py-32" aria-labelledby="principles-title">
        <div aria-hidden className="mm-grid-dark absolute inset-0 -z-10 opacity-70" />
        <InstrumentStage dark
          className="absolute inset-y-0 end-0 -z-10 hidden w-[46%] md:block"
          items={[
            { kind: "mirror", x: -1.6, y: 0.6, z: 0.6, rz: 0.5, rx: 0.3, scale: 1.3 },
            { kind: "explorer", x: 0.4, y: -0.2, z: 1.2, rz: -0.3, scale: 1.3 },
            { kind: "probe", x: 2.0, y: 0.4, z: 0, rz: -2.5, scale: 1.2 },
          ]}
        />
        <div className="container-x">
          <p className="eyebrow mb-4">What we stand for</p>
          <h2 id="principles-title" className="display max-w-3xl text-[clamp(2.2rem,4.6vw,4.2rem)] leading-[0.95]" data-split>
            <Words text="Four promises," accent="every order." accentClass="accent text-teal" />
          </h2>
          <dl className="mt-14 grid max-w-3xl gap-x-12 border-t border-white/10 sm:grid-cols-2" data-stagger>
            {PRINCIPLES.map((p) => (
              <div key={p.k} className="flex flex-col gap-3 border-b border-white/10 py-8">
                <span className="font-mono text-xs text-teal" dir="ltr">{p.k}</span>
                <dt className="text-2xl font-semibold tracking-[-0.03em] text-white">{p.title}</dt>
                <dd className="max-w-md leading-relaxed text-white/65">{p.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------- the doors ---------- */}
      <section className="container-x py-20 lg:py-28" aria-labelledby="doors-title">
        <h2 id="doors-title" className="display mb-10 text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]" data-split>
          <Words text="Step" accent="inside." />
        </h2>
        <ul className="grid gap-3 md:grid-cols-3" data-stagger>
          {[
            { world: "students" as const, href: "/students", k: "Journey 01", title: "Students", text: `${categories.filter((c) => !c.parent_id).length} categories across ${years.length || 5} academic years.`, dark: false },
            { world: "dentists" as const, href: "/dentists", k: "Journey 02", title: "Dentists", text: "Professional supplies, organised by the work you do.", dark: true },
            { world: "clinic" as const, href: "/clinic-setup", k: "Journey 03", title: "Setup your clinic", text: "Chairs, sterilisation, X-ray and ready packages.", dark: true },
          ].map((d) => (
            <li key={d.href}>
              <WorldLink world={d.world} href={d.href}
                className={`group flex h-full min-h-56 flex-col justify-between rounded-[1.75rem] p-7 transition-colors duration-500 ${d.dark ? "on-dark bg-navy-deep text-white hover:bg-navy" : "border border-line bg-aqua hover:border-navy"}`}>
                <span className="flex items-start justify-between">
                  <span className={`font-mono text-xs uppercase tracking-[0.14em] ${d.dark ? "text-teal" : "text-teal-strong"}`}>{d.k}</span>
                  <span className={`grid size-11 place-items-center rounded-full transition-transform duration-500 group-hover:rotate-45 ${d.dark ? "bg-teal text-navy-deep" : "bg-navy text-white"}`}><ArrowUpRight className="size-5" /></span>
                </span>
                <span>
                  <span className={`block text-[clamp(1.8rem,3vw,2.6rem)] font-semibold leading-none tracking-[-0.05em] ${d.dark ? "text-white" : "text-navy-deep"}`}>{d.title}</span>
                  <span className={`mt-3 block text-sm ${d.dark ? "text-white/65" : "text-muted"}`}>{d.text}</span>
                </span>
              </WorldLink>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-muted">
          Prefer to talk? <Link href="#contact" className="font-medium text-navy underline-offset-4 hover:underline">Reach us below</Link>.
        </p>
      </section>

      <div id="contact"><ContactBlock store={settings.store} t={t} locale="en" /></div>
    </>
  );
}
