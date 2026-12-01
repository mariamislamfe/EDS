"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/i18n";
import { cart } from "@/lib/store";
import { useCleanImages } from "@/lib/useCleanImages";
import { cn } from "@/lib/utils";

export type CarouselProduct = { id: string; slug: string; name: string; price: number; image: string | null; in_stock: boolean; has_variants: boolean };
export type CarouselCategory = { href: string; title: string; count: number; image: string | null; products: CarouselProduct[] };

const AUTO_MS = 6000;
/** how many photos per category are checked for a clean (white) background */
const HERO_CANDIDATES = 4;

/** photos a category's showcase can use, best sellers first */
const candidates = (c: CarouselCategory) =>
  [...c.products.map((p) => p.image), c.image].filter((x): x is string => Boolean(x)).slice(0, HERO_CANDIDATES);

/** the first photo with a clean white background, else the first photo */
function pickHero(c: CarouselCategory, clean: Set<string>) {
  const list = candidates(c);
  const src = list.find((x) => clean.has(x)) ?? list[0];
  return src ? { src, cutout: clean.has(src) } : null;
}

/**
 * Full-screen cinematic category stage — exactly one screen tall.
 *  - backdrop: the site's navy with soft brand light and the category's name
 *    as a giant ghost title
 *  - cards on a 3D arc: the centre card faces the viewer; neighbours turn
 *    toward it, step back and down, and dim
 *  - every card looks the same: a soft teal showcase with the category name
 *    and its best seller standing on it as a cut-out (photos with a white
 *    background are preferred and blended into the panel, so no white box),
 *    plus the category's products listed with prices and quick add
 */
export function CategoryCarousel({ items, heading }: { items: CarouselCategory[]; heading?: React.ReactNode }) {
  const n = items.length;
  const [active, setActive] = useState(0);
  const [drag, setDrag] = useState(0);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  const [box, setBox] = useState({ w: 680, h: 410, narrow: false });
  const stage = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; moved: boolean } | null>(null);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const cw = el.clientWidth, ch = el.clientHeight;
      const narrow = cw < 760;
      if (narrow) {
        const w = Math.min(cw * 0.8, 340, (ch * 0.86) / 1.62);
        setBox({ w, h: w * 1.62, narrow });
      } else {
        const w = Math.min(cw * 0.46, 700, (ch * 0.78) / 0.6);
        setBox({ w, h: w * 0.6, narrow });
      }
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { setVisible(e.isIntersecting); if (e.isIntersecting) setSeen(true); }, { threshold: 0.35 });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);

  // the photos are checked only once the section has been on screen
  const clean = useCleanImages(seen ? items.flatMap(candidates) : []);

  const go = useCallback((d: number) => setActive((a) => (a + d + n) % n), [n]);

  useEffect(() => {
    if (!visible || hover || start.current || n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => go(1), AUTO_MS);
    return () => window.clearTimeout(t);
  }, [active, visible, hover, go, n]);

  if (!n) return null;
  const { w, h, narrow } = box;
  const gap = w * (narrow ? 0.86 : 0.94);
  const rel = (i: number) => {
    let d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };
  const cur = items[active];

  return (
    <div className="relative flex h-[100svh] min-h-[38rem] flex-col overflow-hidden sm:min-h-[36rem]"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>

      {/* ---------- backdrop: the site's one navy (same as the footer), soft brand light ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-navy-deep">
        <div className="mm-grid-dark absolute inset-0 opacity-60 [mask-image:radial-gradient(70%_60%_at_50%_50%,#000,transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(55%_50%_at_50%_50%,rgb(4_61_116/0.9),transparent_75%)]" />
        <p key={cur.href} className="cat-ghost absolute inset-x-0 top-[46%] -translate-y-1/2 select-none whitespace-nowrap text-center font-display text-[clamp(5rem,17vw,16rem)] font-extrabold uppercase leading-none tracking-[-0.05em] text-white/[0.04]">
          {cur.title}
        </p>
        {/* soft floor under the cards */}
        <div className="absolute inset-x-[15%] bottom-[12%] h-[18%] rounded-[50%] bg-[radial-gradient(50%_50%_at_50%_50%,rgb(101_194_199/0.14),transparent_72%)]" />
      </div>

      {heading}

      {/* ---------- 3D stage ---------- */}
      <div
        ref={stage}
        className="relative min-h-0 flex-1 touch-pan-y select-none [perspective:1800px]"
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest("a,button")) return; start.current = { x: e.clientX, moved: false }; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current.x;
          if (Math.abs(dx) > 6) start.current.moved = true;
          setDrag(dx);
        }}
        onPointerUp={() => {
          if (!start.current) return;
          const steps = Math.round(-drag / (gap * 0.5));
          if (steps) go(Math.max(-2, Math.min(2, steps)));
          setDrag(0);
          window.setTimeout(() => (start.current = null), 0);
        }}
        onPointerCancel={() => { start.current = null; setDrag(0); }}
        role="region" aria-roledescription="carousel" aria-label="Categories"
      >
        {items.map((c, i) => {
          const d = rel(i);
          const pos = d + drag / gap;
          const abs = Math.abs(pos);
          if (abs > 2.6) return null;
          const s = Math.sign(pos);
          const x = pos * gap;
          const z = -Math.min(abs, 2.5) * w * 0.42;
          const y = Math.pow(Math.min(abs, 2.5), 1.4) * h * 0.07;   // neighbours sit lower
          const turn = -s * Math.min(abs, 1) * 30 - s * Math.max(0, Math.min(abs, 2.5) - 1) * 10;
          const center = d === 0;
          return (
            <div key={c.href}
              className={cn("absolute left-1/2 top-1/2 will-change-transform [transform-style:preserve-3d]",
                drag ? "" : "transition-[transform,opacity] duration-[1000ms] ease-[cubic-bezier(.2,.8,.2,1)]")}
              style={{
                width: w, height: h,
                transform: `translate3d(calc(-50% + ${x}px), calc(-54% + ${y}px), ${z}px) rotateY(${turn}deg)`,
                zIndex: 20 - Math.round(abs * 4),
                opacity: 1 - Math.max(0, abs - 1.8) * 1.1,
              }}
              onClick={(e) => {
                if (start.current?.moved) { e.preventDefault(); return; }
                if (!center) { e.preventDefault(); go(d); }
              }}
              aria-hidden={!center}
              inert={!center}
            >
              <CategoryCard c={c} hero={seen && clean ? pickHero(c, clean.clean) : null} index={i} n={n} center={center} active={active} near={abs < 1.6} narrow={narrow} w={w} h={h} dim={Math.min(abs, 2) * 0.36} />
            </div>
          );
        })}
      </div>

      {/* ---------- controls ---------- */}
      <div className="relative z-30 flex flex-col items-center gap-2.5 px-4 pb-5 pt-1 sm:pb-7">
        <div className="flex w-full max-w-md items-center gap-3 rounded-xl border border-white/15 bg-white/[0.07] p-2 text-white backdrop-blur-md">
          <button type="button" onClick={() => go(-1)} className="grid size-11 shrink-0 place-items-center rounded-lg bg-white/10 transition-colors hover:bg-white/20" aria-label="Previous category">
            <ArrowLeft className="size-4" />
          </button>
          <Link href={cur.href} className="group flex min-w-0 flex-1 items-center gap-3">
            <span className="size-3 shrink-0 rounded-full bg-teal" />
            <span key={cur.href} className="min-w-0 animate-[fade_.4s_ease]">
              <span className="block truncate text-sm font-semibold group-hover:text-teal">{cur.title}</span>
              <span className="block truncate text-xs text-white/60">{cur.count} products<span className="max-sm:hidden"> · Shop the range</span></span>
            </span>
          </Link>
          <span className="hidden shrink-0 font-mono text-xs tabular-nums text-white/50 sm:block" dir="ltr">{String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
          <button type="button" onClick={() => go(1)} className="grid size-11 shrink-0 place-items-center rounded-lg bg-white/10 transition-colors hover:bg-white/20" aria-label="Next category">
            <ArrowRight className="size-4" />
          </button>
        </div>
        <ol className="flex gap-1.5" aria-hidden>
          {items.map((c, i) => <li key={c.href} className={cn("h-1 rounded-full transition-all duration-500", i === active ? "w-7 bg-white" : "w-2 bg-white/25")} />)}
        </ol>
      </div>
    </div>
  );
}

function CategoryCard({ c, hero, index, n, center, active, narrow, w, h, dim }: {
  c: CarouselCategory; hero: { src: string; cutout: boolean } | null; index: number; n: number; center: boolean; active: number; near: boolean; narrow: boolean; w: number; h: number; dim: number;
}) {
  // "&" and other short joiners stay on the line before them
  const words = c.title.split(" ").reduce<string[]>((acc, wd) => {
    if (acc.length && wd.length <= 2) acc[acc.length - 1] += ` ${wd}`; else acc.push(wd);
    return acc;
  }, []);
  // as many product rows as the card's height allows (1–3), so the button is never cut off
  const rows = narrow ? Math.floor((h * 0.5 - 84) / 60) : Math.floor((h * 0.9 - 130) / 64);
  const list = c.products.slice(0, Math.max(1, Math.min(3, rows)));
  // the title fills the showcase: sized by its longest word, never spilling out
  const longest = Math.max(...words.map((x) => x.length), 4);
  const panelW = narrow ? w : w * 0.54;
  const titlePx = Math.min(narrow ? 34 : 48, (panelW * 0.8) / (longest * 0.6));
  // the product stands below the title, never on top of it
  const panelH = narrow ? h * 0.5 : h;
  const titleTop = panelH * (narrow ? 0.08 : 0.09);
  const titleEnd = titleTop + words.length * titlePx * 0.98;

  return (
    <div className="group/card relative size-full">
      {/* the card body (clipped) */}
      <div className={cn("absolute inset-0 overflow-hidden rounded-2xl bg-white ring-1 ring-white/60 transition-shadow duration-700",
        center ? "shadow-[0_70px_120px_-40px_rgb(0_0_0/0.85)]" : "shadow-[0_40px_80px_-40px_rgb(0_0_0/0.7)]")}>
        {/* showcase: the same soft brand teal on every card */}
        <div className={cn("absolute bg-[linear-gradient(160deg,#eef8f9_0%,#dbf0f2_55%,#c8e7ea_100%)]", narrow ? "inset-x-0 top-0 h-[50%]" : "inset-y-0 start-0 w-[54%]")}
          style={{ borderRadius: narrow ? "0 0 62% 18% / 0 0 22% 10%" : "0 58% 34% 0 / 0 46% 54% 0" }}>
          {/* light halo the product stands in front of */}
          <span aria-hidden className="absolute inset-x-[10%] bottom-[4%] aspect-square max-h-[70%] rounded-full bg-[radial-gradient(closest-side,#fff_0%,rgb(255_255_255/0.6)_55%,transparent_100%)] mx-auto" />
          <p key={center ? `t${active}` : "t"} className={cn("absolute start-[7%] max-w-[86%] whitespace-nowrap font-display font-bold leading-[0.98] tracking-[-0.035em] text-navy-deep", center && "cat-title-in")}
            style={{ fontSize: titlePx, top: titleTop }}>
            {words.map((wd, k) => <span key={k} className="block">{wd}</span>)}
          </p>
          <span aria-hidden className="absolute start-[7%] h-[3px] w-10 rounded-full bg-teal" style={{ top: titleEnd + 8 }} />
          {hero && (
            <span key={center ? `p${active}` : "p"}
              className={cn("absolute start-[6%]", narrow ? "end-[20%]" : "end-[14%]",
                // white-background photos blend into the panel (no white box); others keep a neat frame
                hero.cutout ? "mix-blend-multiply" : "overflow-hidden rounded-xl bg-white shadow-[0_24px_40px_-22px_rgb(0_0_0/0.4)]",
                center && "cat-pop")}
              style={{ top: titleEnd + panelH * 0.06, bottom: panelH * (narrow ? 0.05 : 0.07) }}>
              <Image src={hero.src} alt="" fill sizes="(min-width:760px) 22vw, 60vw"
                className={cn("object-contain transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover/card:scale-[1.05]",
                  hero.cutout ? "brightness-[1.035] contrast-[1.04]" : "p-[8%]")} />
            </span>
          )}
        </div>

        {/* details */}
        <div className={cn("absolute flex flex-col", narrow ? "inset-x-0 bottom-0 top-[50%] px-4 pb-4 pt-3" : "inset-y-0 end-0 w-[46%] py-[5%] pe-[5%] ps-[3%]")}>
          {!narrow && (
            <>
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-navy-deep">{c.count} products</span>
                <span className="font-mono text-[0.66rem] tracking-[0.16em] text-slate-400" dir="ltr">{String(index + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
              </p>
              <p className="mt-4 grid grid-cols-[1fr_auto] border-b border-slate-200 pb-2 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-slate-400">
                <span>Product</span><span>Price</span>
              </p>
            </>
          )}
          <ul className={cn("flex flex-col", narrow ? "gap-1" : "")}>
            {list.map((p) => <Row key={p.id} p={p} compact={narrow} />)}
          </ul>
          <div className="mt-auto flex items-center justify-between gap-3 pt-3">
            {narrow && <span className="text-xs text-slate-500">{c.count} products</span>}
            <Link href={c.href} prefetch={false}
              className="ms-auto inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-deep px-4 text-sm font-medium text-white transition-[background-color,gap] duration-300 hover:gap-3 hover:bg-navy">
              Shop category <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* dimming veil for the neighbours */}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl bg-abyss transition-opacity duration-[1000ms]" style={{ opacity: dim }} />
    </div>
  );
}

function Row({ p, compact }: { p: CarouselProduct; compact: boolean }) {
  const [done, setDone] = useState(false);
  const href = `/products/${encodeURIComponent(p.slug)}`;
  const canAdd = p.in_stock && !p.has_variants;
  return (
    <li className={cn("flex items-center gap-3 border-b border-slate-200/80", compact ? "py-1.5" : "py-2.5")}>
      <Link href={href} prefetch={false} className="product-tile relative size-10 shrink-0 overflow-hidden rounded-md">
        {p.image && <Image src={p.image} alt="" fill sizes="40px" className="object-contain p-1" />}
      </Link>
      <Link href={href} prefetch={false} className="min-w-0 flex-1 truncate text-[0.82rem] text-ink hover:underline">{p.name}</Link>
      <span className="shrink-0 text-[0.8rem] font-medium tabular-nums text-navy-deep" dir="ltr">{formatPrice(p.price, "en")}</span>
      {canAdd ? (
        <button type="button" aria-label={done ? `Added: ${p.name}` : `Add ${p.name} to cart`}
          onClick={() => {
            cart.add({ type: "product", id: p.id, variantId: null, snapshot: { slug: p.slug, name_en: p.name, name_ar: null, image: p.image, price: p.price } });
            setDone(true); window.setTimeout(() => setDone(false), 1400);
          }}
          className={cn("grid size-11 shrink-0 place-items-center rounded-lg transition-colors -me-2", done ? "text-success" : "text-navy hover:bg-slate-100")}>
          {done ? <Check className="size-4" /> : <Plus className="size-4" />}
        </button>
      ) : (
        <Link href={href} prefetch={false} aria-label={`${p.in_stock ? "Choose options" : "View"}: ${p.name}`}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors -me-2 hover:bg-slate-100 hover:text-navy">
          <ArrowUpRight className="size-4" />
        </Link>
      )}
    </li>
  );
}
