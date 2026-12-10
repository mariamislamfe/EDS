"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks } from "lucide-react";

/** Floating "Check my list" button: opens the free list checker (hidden where it would get in the way). */
export function ListLauncher() {
  const path = usePathname();
  if (path.startsWith("/list-check") || path.startsWith("/checkout") || path.startsWith("/cart")) return null;
  return (
    <Link href="/list-check" aria-label="Check my university list"
      className="group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex size-14 items-center justify-center gap-2 rounded-full bg-navy-deep text-white shadow-[0_20px_40px_-16px_rgb(2_42_82/0.7)] transition-transform duration-500 ease-[var(--ease-out-soft)] hover:-translate-y-0.5 sm:w-auto sm:justify-start sm:pe-5 sm:ps-4">
      <span className="relative grid size-8 place-items-center rounded-full bg-teal text-navy-deep">
        <ListChecks className="size-4" />
        <span className="pin-pulse absolute inset-0 rounded-full bg-teal/60" aria-hidden />
      </span>
      <span className="sr-only text-sm font-medium sm:not-sr-only">Check my list</span>
    </Link>
  );
}
