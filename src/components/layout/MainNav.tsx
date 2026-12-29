"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { enterWorld, type World } from "@/components/fx/Cinematic";

type Year = { slug: string; name: string; number: number; tagline: string; count: number };
type Item = { slug: string; name: string; count?: number; cover?: string | null };
type Package = { slug: string; name: string; image: string | null; price: number; items: number };
type Panel = "students" | "dentists" | "clinic" | null;

/**
 * Desktop navigation: a sliding indicator follows the hovered item, and three
 * menus (Students, Dentists, Setup your clinic) open below the bar as a
 * floating card of dark glass — the header itself never turns into a white bar.
 */
export function MainNav({ years, specialties, dentistCats, clinicCats, packages }: {
  years: Year[]; specialties: Item[]; dentistCats: Item[]; clinicCats: Item[]; packages: Package[];
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState<Panel>(null);
  // `snap` = the pill was hidden: place it instantly under the item, then fade in (no slide from the edge)
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number; on: boolean; snap: boolean }>({ x: 0, y: 0, w: 0, h: 0, on: false, snap: true });
  const nav = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number>(0);

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); setOpen(null); }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const point = useCallback((el: HTMLElement | null) => {
    if (!el || !nav.current) return;
    const a = el.getBoundingClientRect(), b = nav.current.getBoundingClientRect();
    setPill((p) => ({ x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height, on: true, snap: !p.on }));
  }, []);

  const enter = (panel: Panel) => (e: React.SyntheticEvent<HTMLElement>) => {
    window.clearTimeout(closeTimer.current);
    point(e.currentTarget);
    setOpen(panel);
  };
  const leave = () => {
    closeTimer.current = window.setTimeout(() => { setOpen(null); setPill((p) => ({ ...p, on: false })); }, 160);
  };

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const items: { href: string; label: string; panel: Panel; world?: World }[] = [
    { href: "/shop", label: "Shop", panel: null },
    { href: "/students", label: "For Students", panel: "students", world: "students" },
    { href: "/dentists", label: "For Dentists", panel: "dentists", world: "dentists" },
    { href: "/clinic-setup", label: "Clinic Setup", panel: "clinic", world: "clinic" },
    { href: "/about", label: "About Us", panel: null },
  ];

  return (
    <div className="hidden h-full lg:flex" onMouseLeave={leave}>
      <div ref={nav} className="nav-pill relative flex h-full items-center">
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute left-0 top-0 rounded-full bg-aqua-2 will-change-transform",
            pill.snap ? "transition-opacity duration-200" : "transition-[transform,width,opacity] duration-[420ms] ease-[var(--ease-out-soft)]",
          )}
          style={{ transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`, width: pill.w, height: pill.h, opacity: pill.on ? 1 : 0 }}
        />
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            onMouseEnter={enter(it.panel)}
            onFocus={enter(it.panel)}
            onClick={(e) => {
              if (!it.world || pathname.startsWith(it.href) || e.metaKey || e.ctrlKey || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
              e.preventDefault();
              setOpen(null);
              enterWorld(it.world, it.href);
            }}
            aria-expanded={it.panel ? open === it.panel : undefined}
            aria-haspopup={it.panel ? "true" : undefined}
            className={cn(
              "relative z-10 flex h-9 items-center whitespace-nowrap rounded-full px-2.5 text-[0.88rem] font-medium transition-colors xl:px-4 xl:text-[0.92rem]",
              active(it.href) ? "text-navy-deep" : "text-ink/70 hover:text-navy-deep",
            )}
          >
            {it.label}
            {active(it.href) && <span aria-hidden className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-teal-strong" />}
          </Link>
        ))}
      </div>

      {open && (
        <div
          key="mega"
          className="absolute inset-x-0 top-full pt-2"
          onMouseEnter={() => window.clearTimeout(closeTimer.current)}
          onMouseLeave={leave}
        >
          <div className="container-x">
            <div data-enter key={open} className="mega-glass on-dark rounded-[1.75rem] p-7 xl:p-8">
              {open === "students" && <StudentsPanel years={years} />}
              {open === "dentists" && <DentistsPanel specialties={specialties} categories={dentistCats} />}
              {open === "clinic" && <ClinicPanel categories={clinicCats} packages={packages} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const side = "flex flex-col gap-3 border-s border-white/10 ps-8";
const sideLink = "text-white/75 transition-colors hover:text-teal";

function SideHead({ label, href, title }: { label: string; href: string; title: string }) {
  return (
    <>
      <p className="eyebrow">{label}</p>
      <Link href={href} className="group/l flex items-center justify-between text-lg font-semibold text-white hover:text-teal">
        {title} <ArrowUpRight className="size-4 transition-transform group-hover/l:-translate-y-0.5 group-hover/l:translate-x-0.5" />
      </Link>
    </>
  );
}

function StudentsPanel({ years }: { years: Year[] }) {
  return (
    <div className="grid grid-cols-[1fr_15rem] gap-10">
      <div>
        <p className="eyebrow mb-4">Shop by academic year</p>
        <ul className="grid grid-cols-5 gap-3">
          {years.map((y, i) => (
            <li key={y.slug}>
              <Link href={`/students/${y.slug}`} className="group/y relative flex h-40 flex-col justify-between overflow-hidden rounded-[1.25rem] border border-white/12 bg-white/[0.05] p-4 transition-colors duration-300 hover:border-teal/50 hover:bg-navy">
                <span className="flex items-center justify-between font-mono text-[0.7rem] text-white/55 group-hover/y:text-teal">
                  <span>Y/0{y.number}</span>
                  {y.count > 0 && <span>{y.count} items</span>}
                </span>
                <span className="display text-[4rem] leading-none text-white transition-[transform,color] duration-500 group-hover/y:-translate-y-1 group-hover/y:text-teal" style={{ transitionDelay: `${i * 20}ms` }}>
                  {y.number}
                </span>
                <span className="text-sm font-medium text-white/85">{y.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className={side}>
        <SideHead label="Students" href="/students" title="All student essentials" />
        <Link href="/bundles" className={sideLink}>Ready-made kits</Link>
        <Link href="/list-check" className={sideLink}>Check my university list</Link>
        <Link href="/shop/browse?audience=student" className={sideLink}>Shop all student products</Link>
        <p className="mt-auto text-sm leading-relaxed text-white/55">Every year comes with its own categories and checklist.</p>
      </div>
    </div>
  );
}

/** A grid of category tiles; past `first` they wait behind a "Show more" tile. */
function CategoryTiles({ categories, href, first = 6 }: { categories: Item[]; href: (slug: string) => string; first?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? categories : categories.slice(0, first);
  const rest = categories.length - shown.length;
  return (
    <ul className="grid max-h-[min(60svh,30rem)] grid-cols-2 gap-2 overflow-y-auto pe-1">
      {shown.map((c) => (
        <li key={c.slug}>
          <Link href={href(c.slug)} className="group/c flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-navy">
            <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-white">
              {c.cover && <Image src={c.cover} alt="" fill sizes="56px" className="cutout object-contain p-1.5 transition-transform duration-500 group-hover/c:scale-110" />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-white [overflow-wrap:anywhere]">{c.name}</span>
              {c.count ? <span className="block text-xs text-white/50" dir="ltr">{c.count}</span> : null}
            </span>
          </Link>
        </li>
      ))}
      {rest > 0 && (
        <li>
          <button type="button" onClick={() => setAll(true)}
            className="flex h-full min-h-[4.5rem] w-full items-center gap-3 rounded-2xl border border-dashed border-white/20 p-2 text-start text-sm font-medium text-white/80 transition-colors hover:border-teal hover:text-teal">
            <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-white/[0.06]"><Plus className="size-5" /></span>
            Show more <span className="text-white/45">+{rest}</span>
          </button>
        </li>
      )}
    </ul>
  );
}

function DentistsPanel({ specialties, categories }: { specialties: Item[]; categories: Item[] }) {
  return (
    <div className="grid grid-cols-[1.5fr_1fr_15rem] gap-10">
      <div>
        <p className="eyebrow mb-4">Categories</p>
        <CategoryTiles categories={categories} href={(slug) => `/dentists/browse?category=${encodeURIComponent(slug)}`} />
      </div>
      <div>
        <p className="eyebrow mb-4">Specialties</p>
        <ul className="grid gap-0.5">
          {specialties.map((s, i) => (
            <li key={s.slug}>
              <Link href={`/dentists/browse?specialty=${encodeURIComponent(s.slug)}`} className="group/s flex items-baseline gap-3 rounded-lg py-1.5 text-white/85 hover:text-teal">
                <span className="w-6 font-mono text-[0.7rem] text-white/40">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[1rem] transition-transform duration-300 group-hover/s:translate-x-1">{s.name}</span>
                {s.count ? <span className="text-xs text-white/40" dir="ltr">{s.count}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className={side}>
        <SideHead label="Dentists" href="/dentists" title="Professional supplies" />
        <Link href="/clinic-setup" className={sideLink}>Setup your clinic</Link>
        <Link href="/shop/browse?audience=dentist" className={sideLink}>Shop all clinic products</Link>
        <Link href="/offers" className={sideLink}>Offers</Link>
      </div>
    </div>
  );
}

function ClinicPanel({ categories, packages }: { categories: Item[]; packages: Package[] }) {
  return (
    <div className={cn("grid gap-10", packages.length ? "grid-cols-[1.5fr_1fr_15rem]" : "grid-cols-[1fr_15rem]")}>
      <div>
        <p className="eyebrow mb-4">Equip the room</p>
        {categories.length ? (
          <CategoryTiles categories={categories} href={(slug) => `/clinic-setup/browse?category=${encodeURIComponent(slug)}`} />
        ) : (
          <p className="text-sm text-white/60">Chairs, sterilisation and X-ray sections are on their way.</p>
        )}
      </div>
      {packages.length > 0 && (
      <div>
        <p className="eyebrow mb-4">Packages</p>
          <ul className="flex flex-col gap-2">
            {packages.map((p) => (
              <li key={p.slug}>
                <Link href={`/bundles/${p.slug}`} className="group/p flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-navy">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-white">
                    {p.image && <Image src={p.image} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-1 text-sm font-medium text-white">{p.name}</span>
                    <span className="block text-xs text-white/55"><span dir="ltr">{formatPrice(p.price, "en")}</span> · {p.items} items</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
      </div>
      )}
      <div className={side}>
        <SideHead label="Setup your clinic" href="/clinic-setup" title="Open your clinic" />
        {packages.length > 0 && <Link href="/clinic-setup#packages" className={sideLink}>All packages</Link>}
        <Link href="/clinic-setup/browse?view=all" className={sideLink}>Browse all clinic equipment</Link>
        <Link href="/list-check" className={sideLink}>Send us your clinic list</Link>
        <p className="mt-auto text-sm leading-relaxed text-white/55">From the first chair to the last bur — and photos of clinics we have equipped.</p>
      </div>
    </div>
  );
}
