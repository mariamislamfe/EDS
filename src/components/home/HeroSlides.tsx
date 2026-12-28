"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { HeroLayers } from "./HeroLayers";

/** layered: the built-in photo, whose instruments can move */
export type HeroSlide = { src: string; alt: string; layered?: boolean };

const SLIDE_MS = 6000;

/**
 * The hero photo: it fills the end half of the hero and melts into the page on
 * the text side. Several photos (Admin → Banners → Homepage hero slideshow)
 * cross-fade; only the visible photo and the next one are loaded. The "01 /"
 * counter sits at the bottom corner, as in the design.
 */
export function HeroSlides({ slides }: { slides: HeroSlide[] }) {
  const n = slides.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loaded, setLoaded] = useState(() => new Set([0, 1 % n]));

  useEffect(() => {
    if (n < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => {
      const next = (i + 1) % n;
      setLoaded((s) => new Set([...s, next, (next + 1) % n]));
      setI(next);
    }, SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [i, n, paused]);

  return (
    <div className="landing-hero-photo relative h-full w-full" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      {slides.map((s, k) => loaded.has(k) && (
        <Image key={s.src} src={s.src} alt={k === i ? s.alt : ""} fill priority={k === 0} loading={k === 0 ? undefined : "lazy"}
          sizes="(min-width:1024px) 58vw, 100vw"
          className={cn("object-cover object-[85%_50%] transition-opacity duration-1000 ease-[var(--ease-out-soft)]", k === i ? "opacity-100" : "opacity-0")} />
      ))}
      {slides[0]?.layered && (
        <div className={cn("absolute inset-0 transition-opacity duration-1000", i === 0 ? "opacity-100" : "opacity-0")}><HeroLayers /></div>
      )}
      <p className="absolute bottom-6 end-6 flex items-center gap-2 font-sans text-sm text-navy-deep lg:bottom-10 lg:end-10" dir="ltr" aria-hidden>
        <span className="font-semibold">{String(i + 1).padStart(2, "0")}</span>
        <span className="text-navy-deep/35">/</span>
        <span className="flex items-center gap-1 text-navy-deep/35">
          {Array.from({ length: Math.max(2, n) }, (_, k) => (
            <span key={k} className={cn("block rounded-full bg-current transition-all", k === i ? "h-1 w-3 text-navy-deep" : "size-1")} />
          ))}
        </span>
      </p>
    </div>
  );
}
