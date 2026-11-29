"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type CarouselCategory = { href: string; title: string; count: number; image: string | null };

const AUTO_MS = 4500;

/**
 * Cinematic category wheel. Cards sit on a gentle arc: the centre card faces
 * the viewer, its neighbours step down along the curve, tilt with it and dim.
 * Loops; drag, swipe, arrows or keys. Each card moves with one transform
 * (compositor only); only cards near the centre load images.
 */
export function CategoryCarousel({ items }: { items: CarouselCategory[] }) {
  const n = items.length;
  const [active, setActive] = useState(0);
  const [drag, setDrag] = useState(0);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);
  const [box, setBox] = useState({ w: 280, narrow: false, top: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; moved: boolean } | null>(null);

  // card size follows the stage (width and height), so the arc always fits the screen
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const cw = el.clientWidth, ch = el.clientHeight;
      const narrow = cw < 640;
      const byHeight = (ch * 0.68) / 1.32;
      const w = Math.max(170, Math.min(narrow ? cw * 0.74 : cw * 0.21, narrow ? 310 : 340, byHeight));
      setBox({ w, narrow, top: Math.max(0, (ch - w * 1.32) * (narrow ? 0.45 : 0.36)) });
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);

  const go = useCallback((d: number) => setActive((a) => (a + d + n) % n), [n]);

  useEffect(() => {
    if (!visible || hover || start.current || n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => go(1), AUTO_MS);
    return () => window.clearTimeout(t);
  }, [active, visible, hover, go, n]);

  if (!n) return null;

  const { w, narrow, top } = box;
  const h = w * 1.32;
  const gap = w * (narrow ? 0.9 : 0.98);   // distance between card centres along the arc
  const R = w * (narrow ? 4.6 : 5.6);      // arc radius: large = gentle curve
  const rel = (i: number) => {
    let d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };
  const cur = items[active];

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
    >
      <div
        ref={stage}
        className="relative min-h-[27rem] flex-1 touch-pan-y select-none overflow-hidden sm:min-h-[30rem]"
        onPointerDown={(e) => { start.current = { x: e.clientX, moved: false }; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current.x;
          if (Math.abs(dx) > 6) start.current.moved = true;
          setDrag(dx);
        }}
        onPointerUp={() => {
          if (!start.current) return;
          const steps = Math.round(-drag / (gap * 0.55));
          if (steps) go(Math.max(-2, Math.min(2, steps)));
          setDrag(0);
          window.setTimeout(() => (start.current = null), 0);
        }}
        onPointerCancel={() => { start.current = null; setDrag(0); }}
        role="region"
        aria-roledescription="carousel"
        aria-label="Categories"
      >
        {/* edges melt into the backdrop */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 start-0 z-30 w-[10%] bg-gradient-to-r from-abyss to-transparent" />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 end-0 z-30 w-[10%] bg-gradient-to-l from-abyss to-transparent" />

        {items.map((c, i) => {
          const d = rel(i);
          const pos = d + drag / gap;
          const abs = Math.abs(pos);
          if (abs > 3.2) return null; // off-stage cards aren't rendered
          const phi = pos * (gap / R);                 // angle on the arc
          const x = R * Math.sin(phi);
          const y = R * (1 - Math.cos(phi));           // cards step down along the curve
          const turn = (phi * 180) / Math.PI * 0.85;   // tilt with the curve
          const scale = 1 - Math.min(abs, 2.5) * 0.07;
          const dim = Math.min(abs, 2) * 0.32;          // neighbours are darker
          const center = d === 0;
          return (
            <Link
              key={c.href}
              href={c.href}
              prefetch={false}
              draggable={false}
              tabIndex={center ? 0 : -1}
              aria-hidden={!center}
              onClick={(e) => {
                if (start.current?.moved) { e.preventDefault(); return; }
                if (!center) { e.preventDefault(); go(d); }
              }}
              className={cn(
                "group absolute left-1/2 flex flex-col overflow-hidden rounded-[1.75rem] border p-2 will-change-transform [backface-visibility:hidden]",
                center
                  ? "border-white/30 bg-[#123a63] shadow-[0_60px_120px_-40px_rgb(0_0_0/0.85),0_0_0_1px_rgb(101_194_199/0.25)]"
                  : "border-white/10 bg-[#0c2f55] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)]",
                drag ? "" : "transition-[transform,opacity] duration-[900ms] ease-[var(--ease-out-soft)]",
              )}
              style={{
                top, width: w, height: h,
                transformOrigin: "50% 100%",
                transform: `translate3d(calc(-50% + ${x}px), ${y}px, 0) rotate(${turn}deg) scale(${scale})`,
                zIndex: 20 - Math.round(abs * 4),
                opacity: 1 - Math.max(0, abs - 2) * 0.9,
              }}
            >
              {/* photo plate */}
              <span className="relative block flex-1 overflow-hidden rounded-[1.35rem] bg-[radial-gradient(80%_70%_at_50%_40%,#fff,#e6edf2)]">
                {c.image && (
                  <Image src={c.image} alt="" fill sizes="(min-width:640px) 340px, 64vw" draggable={false} loading={abs < 1.5 ? "eager" : "lazy"}
                    className="object-contain p-[12%] mix-blend-multiply transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-105" />
                )}
                <span className={cn("absolute inset-x-0 top-3 flex justify-center transition-[opacity,transform] duration-500", center ? "opacity-100" : "-translate-y-1 opacity-0")}>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-deep px-3 py-1.5 text-xs font-medium text-white">
                    Shop now <ArrowUpRight className="size-3.5" />
                  </span>
                </span>
              </span>
              {/* caption */}
              <span className="flex items-end justify-between gap-3 px-2.5 pb-1.5 pt-3 text-white">
                <span className="min-w-0">
                  <span className={cn("block font-display font-semibold leading-tight", "line-clamp-2", center ? "text-lg sm:text-xl" : "text-sm sm:text-base")}>{c.title}</span>
                  <span className="mt-0.5 block text-xs text-white/65 sm:text-sm">{c.count} products</span>
                </span>
                <span className={cn("shrink-0 whitespace-nowrap font-mono text-xs tabular-nums text-white/60 transition-opacity", center ? "opacity-100" : "opacity-0")} dir="ltr">
                  {i + 1} / {n}
                </span>
              </span>
              {/* dimming veil for the neighbours */}
              <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[1.75rem] bg-abyss transition-opacity duration-[900ms]" style={{ opacity: dim }} />
            </Link>
          );
        })}
      </div>

      {/* control pill */}
      <div className="relative z-30 flex flex-col items-center gap-3 px-4 pb-10 pt-2 sm:pb-14">
        <div className="flex w-full max-w-md items-center gap-3 rounded-full border border-white/15 bg-white/[0.06] p-2 text-white backdrop-blur-md">
          <button type="button" onClick={() => go(-1)} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20" aria-label="Previous category">
            <ArrowLeft className="size-4" />
          </button>
          <Link href={cur.href} className="group flex min-w-0 flex-1 items-center gap-3">
            <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-white">
              {cur.image && <Image src={cur.image} alt="" fill sizes="44px" className="object-contain p-1.5 mix-blend-multiply" />}
            </span>
            <span key={cur.href} className="min-w-0 animate-[fade_.4s_ease]">
              <span className="block truncate text-sm font-semibold group-hover:text-teal">{cur.title}</span>
              <span className="block truncate text-xs text-white/60">{cur.count} products<span className="max-sm:hidden"> · Shop the range</span></span>
            </span>
          </Link>
          <button type="button" onClick={() => go(1)} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20" aria-label="Next category">
            <ArrowRight className="size-4" />
          </button>
        </div>
        <ol className="flex gap-1.5" aria-hidden>
          {items.map((c, i) => <li key={c.href} className={cn("h-1.5 rounded-full transition-all duration-500", i === active ? "w-6 bg-teal" : "w-1.5 bg-white/30")} />)}
        </ol>
      </div>
    </div>
  );
}
