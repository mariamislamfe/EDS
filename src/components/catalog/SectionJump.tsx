"use client";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** "Jump to a section": a menu of the page's sections; choosing one scrolls to it. */
export function SectionJump({ items, label }: { items: { id: string; label: string; count?: number }[]; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const links = [...root.current!.querySelectorAll<HTMLElement>("a")];
      const i = links.indexOf(document.activeElement as HTMLElement);
      links[(i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const go = (id: string) => (e: React.MouseEvent) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    setOpen(false);
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  };
  return (
    <div ref={root} className="relative w-full sm:w-72" onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="true"
        className="flex h-12 w-full items-center justify-between gap-3 rounded-full border border-white/25 bg-white/10 px-5 text-[0.95rem] font-medium text-white backdrop-blur-md hover:bg-white hover:text-navy-deep">
        {label}<ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="offer-pop absolute inset-x-0 bottom-full z-30 mb-2 max-h-[22rem] overflow-y-auto rounded-[1.25rem] bg-white p-2 text-navy-deep shadow-2xl">
          {items.map((it) => (
            <a key={it.id} href={`#${it.id}`} onClick={go(it.id)} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-[0.94rem] hover:bg-aqua focus-visible:bg-aqua">
              {it.label}{it.count != null && <span className="text-xs tabular-nums text-muted" dir="ltr">{it.count}</span>}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
