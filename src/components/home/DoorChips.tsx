"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { WorldLink, type World } from "@/components/fx/Cinematic";

/**
 * Shortcuts inside a home "door" (Students years, Dentists categories). Each one
 * is its own link straight to that place; past `first` they wait behind "Show more".
 */
export function DoorChips({ world, items, first, tone, round = false }: {
  world: World;
  items: { href: string; label: string; title?: string }[];
  first?: number;
  tone: "light" | "dark";
  round?: boolean;
}) {
  const [all, setAll] = useState(false);
  const shown = all || !first ? items : items.slice(0, first);
  const rest = items.length - shown.length;
  const chip = cn(
    "pointer-events-auto inline-flex min-h-11 items-center justify-center rounded-full border text-sm font-medium transition-colors duration-300",
    round ? "min-w-11 px-3 font-mono" : "px-4",
    tone === "light"
      ? "border-navy/15 bg-white/85 text-navy backdrop-blur-sm hover:border-navy hover:bg-navy hover:text-white"
      : "border-white/20 bg-white/[0.07] text-white/90 backdrop-blur-sm hover:border-navy hover:bg-navy hover:text-white",
  );
  return (
    // opened: the extra chips scroll inside the door instead of pushing its title out (desktop doors have a fixed height)
    <ul className={cn("relative z-10 mt-4 flex flex-wrap gap-2", all && "pointer-events-auto lg:max-h-[7.4rem] lg:overflow-y-auto lg:pe-1 lg:[scrollbar-width:thin]")}>
      {shown.map((it) => (
        <li key={it.href}>
          <WorldLink world={world} href={it.href} className={chip} aria-label={it.title}>{it.label}</WorldLink>
        </li>
      ))}
      {rest > 0 && (
        <li>
          <button type="button" onClick={() => setAll(true)} className={cn(chip, "gap-1.5 border-dashed")}>
            <Plus className="size-4" /> Show more <span className="opacity-60">+{rest}</span>
          </button>
        </li>
      )}
    </ul>
  );
}
