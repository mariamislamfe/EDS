"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * One sideways-scrolling row (the category strip). Shows arrows on pointer
 * devices when there is more to see, fades the cut edge, and brings the
 * selected tab into view on load. Swipe works as usual on touch screens.
 */
export function StripScroller({ children, dark, label }: { children: React.ReactNode; dark: boolean; label: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: false, end: false });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const sync = () => {
      const x = Math.abs(el.scrollLeft), max = el.scrollWidth - el.clientWidth;
      setEdge({ start: x > 4, end: x < max - 4 });
    };
    // the selected tab: centre it in the row (the page itself does not move)
    const on = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (on && el.scrollWidth > el.clientWidth) {
      const left = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
      el.scrollTo({ left: rtl ? Math.min(0, left) : Math.max(0, left) });
    }
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", sync); ro.disconnect(); };
  }, [children]);

  const go = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.7, behavior: "smooth" });
  };
  const arrow = cn(
    "absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border shadow-lg backdrop-blur-md transition-colors [@media(pointer:fine)]:grid",
    dark ? "border-white/25 bg-navy-deep/80 text-white hover:bg-white hover:text-navy-deep" : "border-line bg-white/90 text-navy-deep hover:bg-navy hover:text-white",
  );

  return (
    <div className="relative">
      <div ref={row} role="group" aria-label={label}
        className={cn("overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          edge.start && edge.end ? "[mask-image:linear-gradient(90deg,transparent,#000_4rem,#000_calc(100%-4rem),transparent)]"
            : edge.end ? "[mask-image:linear-gradient(90deg,#000_calc(100%-4rem),transparent)]"
            : edge.start ? "[mask-image:linear-gradient(90deg,transparent,#000_4rem)]" : "")}>
        {children}
      </div>
      {edge.start && <button type="button" onClick={() => go(-1)} className={cn(arrow, "start-0")} aria-label="Previous categories"><ChevronLeft className="size-5 rtl:rotate-180" /></button>}
      {edge.end && <button type="button" onClick={() => go(1)} className={cn(arrow, "end-0")} aria-label="More categories"><ChevronRight className="size-5 rtl:rotate-180" /></button>}
    </div>
  );
}
