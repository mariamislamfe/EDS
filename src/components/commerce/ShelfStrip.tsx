"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Sticky strip of shelf names. Tapping one scrolls to that shelf (and `onPick` lets a
 * collapsible page open it); while scrolling, the shelf on screen is highlighted and
 * kept in view inside the strip. Arrows at both ends show there are more names.
 */
export function ShelfStrip({ items, label, onPick }: {
  items: { id: string; title: string }[]; label: string; onPick?: (id: string) => void;
}) {
  const { locale, t } = useI18n();
  const rtl = locale === "ar";
  const [active, setActive] = useState(items[0]?.id ?? "");
  const [edges, setEdges] = useState({ start: true, end: true });
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(`shelf-${i.id}`)).filter((x): x is HTMLElement => Boolean(x));
    const io = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setActive(seen.target.id.replace(/^shelf-/, ""));
    }, { rootMargin: "-30% 0px -60% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  // which ends still have names hidden past them
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const pos = Math.abs(el.scrollLeft);
      setEdges({ start: pos < 4, end: pos > max - 4 });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", update); ro.disconnect(); };
  }, []);

  // keep the highlighted name visible inside the strip
  useEffect(() => {
    const chip = bar.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    const box = bar.current;
    if (!chip || !box) return;
    const left = chip.offsetLeft - box.clientWidth / 2 + chip.clientWidth / 2;
    box.scrollTo({ left, behavior: "smooth" });
  }, [active]);

  const go = (dir: 1 | -1) => {
    const el = bar.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.7 * (rtl ? -1 : 1), behavior: smooth ? "smooth" : "auto" });
  };

  if (items.length < 2) return null;
  const arrow = "absolute inset-y-0 z-10 flex items-center transition-opacity duration-300";
  const btn = "grid size-11 place-items-center rounded-full border border-line bg-white text-navy shadow-[0_6px_16px_-8px_rgb(2_42_82/0.45)] hover:border-navy";
  return (
    <nav aria-label={label} className="sticky top-0 z-40 mt-6 border-y border-line bg-white/90 backdrop-blur-md">
      <div className="container-x relative">
        <div className={cn(arrow, "start-0 ps-1 pe-4 sm:ps-4 sm:pe-8", rtl ? "bg-gradient-to-l" : "bg-gradient-to-r", "from-white from-55% to-transparent",
          edges.start && "pointer-events-none opacity-0")}>
          <button type="button" onClick={() => go(-1)} tabIndex={edges.start ? -1 : 0} aria-label={t.common.previous} className={btn}>
            {rtl ? <ChevronRight className="size-5" /> : <ChevronLeft className="size-5" />}
          </button>
        </div>
        <div ref={bar} className="flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((i) => (
            <a key={i.id} href={`#shelf-${i.id}`} data-id={i.id} aria-current={active === i.id ? "true" : undefined}
              onClick={(e) => {
                const el = document.getElementById(`shelf-${i.id}`);
                if (!el) return;
                e.preventDefault();
                setActive(i.id);
                onPick?.(i.id);
                // wait a frame so a shelf that was just opened has its full height before scrolling
                requestAnimationFrame(() => el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
                history.replaceState(null, "", `#shelf-${i.id}`);
              }}
              className={cn("inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm transition-colors",
                active === i.id ? "border-navy bg-navy text-white" : "border-line text-ink hover:border-navy")}>
              {i.title}
            </a>
          ))}
        </div>
        <div className={cn(arrow, "end-0 pe-1 ps-4 sm:pe-4 sm:ps-8", rtl ? "bg-gradient-to-r" : "bg-gradient-to-l", "from-white from-55% to-transparent",
          edges.end && "pointer-events-none opacity-0")}>
          <button type="button" onClick={() => go(1)} tabIndex={edges.end ? -1 : 0} aria-label={t.common.next} className={btn}>
            {rtl ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
          </button>
        </div>
      </div>
    </nav>
  );
}
