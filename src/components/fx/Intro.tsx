"use client";
import { useEffect, useState } from "react";

let last = "";

/**
 * Plays a page's opening animation when the visitor arrives, not again when they
 * filter it (/dentists ↔ /dentists/browse are two routes that look like one page).
 */
export function Intro({ page, children }: { page: string; children: React.ReactNode }) {
  const [again] = useState(() => last === page);
  useEffect(() => {
    last = page;
    // cleared a moment after leaving, unless the same page's twin took over
    return () => { last = page; window.setTimeout(() => { if (!document.querySelector(`[data-intro="${page}"]`)) last = ""; }, 1500); };
  }, [page]);
  return <div data-intro={page} className={again ? "no-intro" : undefined}>{children}</div>;
}
