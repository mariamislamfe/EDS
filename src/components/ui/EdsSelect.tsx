"use client";
import Image from "next/image";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type SelectItem = { value: string; label: string; sub?: string | null; image?: string | null; price?: string; disabled?: boolean };

/**
 * A drop-down in the shop's style: picture, full name, price, tick on the chosen one.
 * The menu is drawn over the page (not inside the panel that holds the button), and opens upwards when there
 * is no room below, so nothing cuts it off. Arrows, Home/End, Enter, Esc and typing a letter all work.
 */
export function EdsSelect({ items, value, onChange, label, placeholder = "Choose…", className }: {
  items: SelectItem[]; value: string | null; onChange: (v: string) => void; label: string; placeholder?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ left: number; width: number; top?: number; bottom?: number; max: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = items.find((i) => i.value === value) ?? null;

  const show = () => {
    const r = button.current!.getBoundingClientRect();
    const width = Math.min(Math.max(r.width, 288), window.innerWidth - 16);
    const below = window.innerHeight - r.bottom - 14, above = r.top - 14, up = below < 260 && above > below;
    setBox({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width, max: Math.min(360, up ? above : below), ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
    setOpen(true);
  };
  useLayoutEffect(() => {
    if (open) (menu.current?.querySelector<HTMLElement>("[aria-selected=true]:not([disabled])") ?? menu.current?.querySelector<HTMLElement>("[role=option]:not([disabled])"))?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("scroll", away, true);
    window.addEventListener("resize", close);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("scroll", away, true); window.removeEventListener("resize", close); };
  }, [open]);

  const done = () => { setOpen(false); button.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.nativeEvent.stopImmediatePropagation(); done(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    const list = [...menu.current!.querySelectorAll<HTMLElement>("[role=option]:not([disabled])")];
    const i = list.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "ArrowDown" ? (i + 1) % list.length : e.key === "ArrowUp" ? (i - 1 + list.length) % list.length : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1
      : e.key.length === 1 && e.key !== " " ? list.findIndex((el) => el.textContent?.trim().toLowerCase().startsWith(e.key.toLowerCase())) : -1;
    if (to >= 0) { e.preventDefault(); list[to]?.focus(); }
  };
  const row = (it: SelectItem) => (
    <>
      {it.image !== undefined && (
        <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-cloud">{it.image && <Image src={it.image} alt="" fill sizes="44px" className="cutout object-contain p-1" />}</span>
      )}
      <span className="min-w-0 flex-1 text-start">
        <span className="block text-sm font-medium leading-snug wrap-anywhere" dir="auto">{it.label}</span>
        {it.sub && <span className="block text-xs opacity-65">{it.sub}</span>}
      </span>
      {it.price && <span className="shrink-0 text-sm font-semibold tabular-nums" dir="ltr">{it.price}</span>}
    </>
  );
  return (
    <>
      <button ref={button} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${current?.label ?? placeholder}`}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); show(); } }}
        className={cn("flex min-h-11 w-full items-center gap-2.5 rounded-xl border bg-white px-2.5 py-1.5 text-navy-deep transition-colors hover:border-navy", open ? "border-navy ring-2 ring-teal/40" : "border-line", className)}>
        {current ? row(current) : <span className="flex-1 text-start text-sm text-muted">{placeholder}</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && box && createPortal(
        <div ref={menu} role="listbox" aria-label={label} onKeyDown={onKey}
          style={{ left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max }}
          className="offer-pop fixed z-[90] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-1.5 shadow-[0_30px_60px_-20px_rgb(2_42_82/0.45)]">
          {items.map((it) => (
            <button key={it.value} type="button" role="option" aria-selected={it.value === value} disabled={it.disabled} onClick={() => { onChange(it.value); done(); }}
              className={cn("flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-navy-deep outline-none transition-colors hover:bg-aqua focus-visible:bg-aqua focus-visible:ring-2 focus-visible:ring-teal disabled:opacity-45", it.value === value && "bg-aqua")}>
              {row(it)}<Check className={cn("size-4 shrink-0 text-teal-strong", it.value !== value && "invisible")} />
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}
