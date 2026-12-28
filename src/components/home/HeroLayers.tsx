"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const L = "/home/landing/hero-layer-";
/* The built-in hero photo, separated: position and size of each cut-out inside the 4:3 photo, and the point it swings from (its base). */
const TOOLS = [
  { name: "explorer", box: { left: "55.5%", top: "32%", width: "36.556%", height: "68%" }, origin: "59.4% 98.5%", depth: 0.9, sec: 9 },
  { name: "probe", box: { left: "41.778%", top: "9.926%", width: "38.222%", height: "86.815%" }, origin: "46.4% 96.3%", depth: -0.6, sec: 11 },
  { name: "mirror", box: { left: "23.333%", top: "17.852%", width: "53.5%", height: "82.148%" }, origin: "71.7% 100%", depth: 1.2, sec: 8 },
] as const;

/**
 * Brings the built-in hero photo to life: each instrument sways slowly on its own rhythm and
 * leans a little towards the pointer. It lies exactly over the flat photo and appears once all
 * its parts are loaded, so nothing shifts. With reduced motion the flat photo simply stays.
 */
export function HeroLayers() {
  const stage = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // after the page is interactive: the flat photo is the one that has to appear fast
    const t = window.setTimeout(() => setOn(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!on || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => stage.current?.style.setProperty("--lean", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3)));
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, [on]);

  if (!on) return null;
  const done = () => setLoaded((n) => n + 1);
  const sizes = "(min-width:1024px) 34vw, 60vw";
  return (
    <div className="absolute inset-0 overflow-hidden [container-type:size]" aria-hidden>
      <div ref={stage} className={cn("hero-stage", loaded > TOOLS.length ? "is-on" : "")}>
        <Image src={`${L}bg.webp`} alt="" fill loading="eager" sizes="(min-width:1024px) 58vw, 100vw" onLoad={done} />
        {TOOLS.map((t) => (
          <span key={t.name} className="hero-lean absolute inset-0" style={{ transformOrigin: t.origin, ["--depth" as string]: `${t.depth}deg` }}>
            <span className="hero-sway absolute inset-0" style={{ transformOrigin: t.origin, animationDuration: `${t.sec}s`, animationDirection: t.depth < 0 ? "reverse" : undefined }}>
              <span className="absolute" style={t.box}>
                <Image src={`${L}${t.name}.webp`} alt="" fill loading="eager" sizes={sizes} onLoad={done} />
              </span>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
