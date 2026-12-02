"use client";
import { useLayoutEffect } from "react";

/**
 * Shown with a page's loading skeleton: the new page starts at its top, so a click
 * made far down a long page doesn't leave the visitor looking at the footer while
 * the next page loads.
 */
export function ScrollToTop() {
  useLayoutEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return null;
}
