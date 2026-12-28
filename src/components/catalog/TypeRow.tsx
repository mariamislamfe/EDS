import Image from "next/image";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { StripScroller } from "./StripScroller";

export type TypeItem = { label: string; href: string; active: boolean; count?: number; image?: string | null; all?: boolean };

/** Product types in one row above the list, each with its picture (Admin → Categories → image). `sub`: the open type's own sub-types. */
export function TypeRow({ items, sub = [], label }: { items: TypeItem[]; sub?: TypeItem[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 sm:-mx-6 lg:mx-0">
      <StripScroller dark={false} label={label}>
        <ul className="flex w-max gap-2.5 px-4 py-1 sm:px-6 lg:px-0">
          {items.map((it) => (
            <li key={it.href}>
              <Link href={it.href} scroll={false} aria-current={it.active ? "page" : undefined}
                className={cn("flex h-16 items-center gap-3 whitespace-nowrap rounded-2xl border pe-4 ps-2 text-[0.92rem] font-medium transition-colors",
                  it.active ? "border-navy bg-navy text-white" : "border-line bg-white text-navy-deep hover:border-navy")}>
                <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-cloud text-navy">
                  {it.all ? <LayoutGrid className="size-5" strokeWidth={1.7} /> : it.image && <Image src={it.image} alt="" fill sizes="48px" className="cutout object-contain p-1" />}
                </span>
                <span>{it.label}{it.count != null && <span className="block text-xs font-normal tabular-nums opacity-60" dir="ltr">{it.count}</span>}</span>
              </Link>
            </li>
          ))}
        </ul>
      </StripScroller>
      {sub.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 px-4 sm:px-6 lg:px-0">
          {sub.map((it) => (
            <li key={it.href}>
              <Link href={it.href} scroll={false} aria-current={it.active ? "page" : undefined}
                className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm", it.active ? "border-navy bg-navy text-white" : "border-line text-navy-deep hover:border-navy")}>
                {it.label}<span className="text-xs opacity-60" dir="ltr">{it.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
