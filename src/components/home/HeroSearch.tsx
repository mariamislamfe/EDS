"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { formatPrice, pick } from "@/lib/i18n";
import { useSuggest } from "@/components/layout/useSuggest";
import { cn } from "@/lib/utils";

const TYPED = ["K-files", "composite", "burs", "endo motor", "impression trays", "apex locator", "gloves"];

/** Placeholder that types itself: "Search for K-files…" (static under reduced motion). */
function useTypedWord(active: boolean) {
  const [text, setText] = useState(TYPED[0]);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let w = 0, c = TYPED[0].length, deleting = true, t = 0;
    const tick = () => {
      if (deleting) {
        c--;
        if (c <= 0) { deleting = false; w = (w + 1) % TYPED.length; c = 0; }
      } else {
        c++;
        if (c >= TYPED[w].length) { deleting = true; setText(TYPED[w]); t = window.setTimeout(tick, 1700); return; }
      }
      setText(TYPED[w].slice(0, Math.max(0, c)));
      t = window.setTimeout(tick, deleting ? 45 : 85);
    };
    t = window.setTimeout(tick, 1800);
    return () => window.clearTimeout(t);
  }, [active]);
  return text;
}

/** The large search field of the homepage hero: live results while typing, Arabic or English. */
export function HeroSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const { items, loading, ready } = useSuggest(q);
  const typed = useTypedWord(!focused && !q);
  const open = focused && ready;

  useEffect(() => {
    if (!focused) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setFocused(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [focused]);

  const go = (href: string) => { setFocused(false); setQ(""); router.push(href); };

  return (
    <div ref={box} className="relative z-30 w-full max-w-lg">
      <form role="search" onSubmit={(e) => {
        e.preventDefault();
        if (active >= 0 && items[active]) return go(`/products/${encodeURIComponent(items[active].slug)}`);
        if (q.trim()) go(`/shop/browse?q=${encodeURIComponent(q.trim())}`);
      }}>
        <label className="flex h-[3.6rem] items-center gap-3 rounded-full border border-navy-deep/10 bg-white pe-1.5 ps-5 shadow-[0_24px_50px_-28px_rgb(2_42_82/0.55)] transition-colors focus-within:border-teal-strong">
          <Search className="size-5 shrink-0 text-teal-strong" />
          <span className="relative min-w-0 flex-1">
            <input value={q} dir="auto"
              onChange={(e) => { setQ(e.target.value); setActive(-1); setFocused(true); }}
              onFocus={() => setFocused(true)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
                if (e.key === "Escape") { setFocused(false); (e.target as HTMLInputElement).blur(); }
              }}
              aria-label="Search products" role="combobox" aria-expanded={open} aria-controls="hero-search-results"
              aria-activedescendant={active >= 0 ? `hr-${active}` : undefined}
              autoComplete="off" enterKeyHint="search" maxLength={120}
              className="w-full bg-transparent text-base text-ink outline-none" />
            {!q && (
              <span aria-hidden className="pointer-events-none absolute inset-y-0 start-0 flex items-center whitespace-nowrap text-base text-muted">
                Search for&nbsp;<span className="text-navy-deep">{typed}</span><span className="hero-caret ms-px h-5 w-px bg-teal-strong" />
              </span>
            )}
          </span>
          <button type="submit" className="grid h-11 min-w-11 shrink-0 place-items-center rounded-full bg-aqua-2 px-3 text-sm font-semibold text-navy-deep transition-colors hover:bg-teal sm:px-5" aria-label="Search">
            <span className="hidden sm:inline">Search</span><ArrowRight className="size-4 sm:hidden" />
          </button>
        </label>
      </form>

      {open && (
        <div data-enter className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-[0_40px_80px_-30px_rgb(2_42_82/0.5)]">
          <div className="max-h-[min(50svh,24rem)] overflow-y-auto p-2" aria-live="polite">
            {loading && items.length === 0 && <div className="flex flex-col gap-2 p-2">{[0, 1, 2].map((k) => <div key={k} className="skeleton h-12" />)}</div>}
            {!loading && items.length === 0 && <p className="p-5 text-center text-sm text-muted">No matches — try another word.</p>}
            {items.length > 0 && (
              <>
                <ul id="hero-search-results" role="listbox" aria-label="Products" className={loading ? "opacity-60" : ""}>
                  {items.map((p, k) => (
                    <li key={p.id} id={`hr-${k}`} role="option" aria-selected={k === active}>
                      <Link href={`/products/${encodeURIComponent(p.slug)}`} prefetch={false} onClick={() => { setFocused(false); setQ(""); }}
                        className={cn("flex min-h-14 items-center gap-3 rounded-xl p-2", k === active ? "bg-mist" : "hover:bg-cloud")}>
                        <span className="product-tile relative size-11 shrink-0 overflow-hidden rounded-lg">
                          {p.image_url && <Image src={p.image_url} alt="" fill sizes="44px" className="object-contain p-1" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-1 text-sm">{pick("en", p.name_en, p.name_ar)}</span>
                          {p.brand_name && <span className="text-xs text-muted">{p.brand_name}</span>}
                        </span>
                        <span className="shrink-0 text-sm font-medium tabular-nums text-navy" dir="ltr">{formatPrice(p.price, "en")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => go(`/shop/browse?q=${encodeURIComponent(q.trim())}`)} className="min-h-11 w-full rounded-xl px-2.5 text-start text-sm font-medium text-teal-strong hover:bg-cloud">
                  See all results for “<bdi>{q.trim()}</bdi>”
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
