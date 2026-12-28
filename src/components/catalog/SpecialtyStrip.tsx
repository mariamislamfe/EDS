"use client";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn, withParams } from "@/lib/utils";
import { StripScroller } from "./StripScroller";

export type SpecialtyItem = { slug: string; name: string; count: number; types: { slug: string; name: string; count: number }[] };

const href = (specialty?: string, category?: string) => withParams("/dentists", {}, { ...(specialty && { specialty }), ...(category && { category }) });

/**
 * The specialties on the Dentists page. The name filters the list by the whole specialty; the small
 * arrow opens its types (Restorative → Composites…), which filter one step further.
 */
export function SpecialtyStrip({ items, active, activeType, allLabel, label }: {
  items: SpecialtyItem[]; active: string | null; activeType: string | null; allLabel: string; label: string;
}) {
  const [open, setOpen] = useState<{ slug: string; x: number; y: number } | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const item = items.find((s) => s.slug === open?.slug);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    const close = () => setOpen(null);
    const down = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !opener.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close(); opener.current?.focus(); return; }
      if (e.key === "Tab") { close(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const links = [...(menu.current?.querySelectorAll<HTMLElement>("a") ?? [])];
      const i = links.indexOf(document.activeElement as HTMLElement);
      links[(i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close); window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = (slug: string) => (e: React.MouseEvent<HTMLButtonElement>) => {
    if (open?.slug === slug) { setOpen(null); return; }
    opener.current = e.currentTarget;
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    const w = Math.min(288, window.innerWidth - 24);
    setOpen({ slug, x: Math.min(Math.max(12, r.left), window.innerWidth - w - 12), y: r.bottom + 8 });
  };

  const pill = (on: boolean) => cn("inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border text-[0.92rem] font-medium transition-colors duration-300",
    on ? "border-teal bg-teal text-navy-deep" : "border-white/20 bg-white/[0.06] text-white/85 backdrop-blur-md hover:border-white hover:bg-white hover:text-navy-deep");

  return (
    <nav aria-label={label} className="-mx-4 sm:-mx-6 lg:mx-0">
      <StripScroller dark label={label}>
        <ul className="flex w-max gap-2 px-4 py-0.5 sm:px-6 lg:px-0">
          <li><Link href={href()} scroll={false} aria-current={!active ? "page" : undefined} className={cn(pill(!active), "px-4")}>{allLabel}</Link></li>
          {items.map((s) => {
            const on = active === s.slug;
            return (
              <li key={s.slug}>
                <span className={pill(on)}>
                  <Link href={href(s.slug)} scroll={false} aria-current={on ? "page" : undefined} className={cn("inline-flex h-full items-center gap-2 ps-4", s.types.length ? "pe-1" : "pe-4")}>
                    {s.name}{s.count > 0 && <span className="text-[0.72rem] tabular-nums opacity-60" dir="ltr">{s.count}</span>}
                  </Link>
                  {s.types.length > 0 && (
                    <button type="button" onClick={toggle(s.slug)} aria-expanded={open?.slug === s.slug} aria-haspopup="true" aria-label={`${s.name}: show types`}
                      className="grid h-full w-11 place-items-center rounded-full">
                      <ChevronDown className={cn("size-4 transition-transform", open?.slug === s.slug && "rotate-180")} />
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </StripScroller>
      {open && item && createPortal(
        <div ref={menu} aria-label={`${item.name} types`} role="group" style={{ left: open.x, top: open.y, maxHeight: `calc(100dvh - ${open.y + 12}px)` }}
          className="offer-pop fixed z-[60] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-[1.25rem] border border-line bg-white p-2 shadow-[0_30px_60px_-25px_rgb(2_42_82/0.5)]">
          {[{ slug: "", name: `All ${item.name}`, count: item.count }, ...item.types].map((ty) => {
            const on = active === item.slug && (activeType ?? "") === ty.slug;
            return (
              <Link key={ty.slug} href={href(item.slug, ty.slug || undefined)} scroll={false} onClick={() => setOpen(null)} aria-current={on ? "page" : undefined}
                className={cn("flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-[0.92rem]", on ? "bg-navy text-white" : "text-navy-deep hover:bg-aqua focus-visible:bg-aqua")}>
                {ty.name}<span className="text-xs tabular-nums opacity-55" dir="ltr">{ty.count}</span>
              </Link>
            );
          })}
        </div>, document.body)}
    </nav>
  );
}
