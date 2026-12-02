"use client";
import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Round button that appears once the visitor is well down a page and takes them back to the top. */
export function BackToTop() {
  const { locale } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => { raf = 0; setShow(window.scrollY > window.innerHeight * 1.2); };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  return (
    <button type="button" aria-label={locale === "ar" ? "الرجوع لأعلى الصفحة" : "Back to top"} tabIndex={show ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className={cn(
        // stacked above the assistant button (bottom-right, 3.5rem tall)
        "fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.25rem)] right-5 z-40 grid size-12 place-items-center rounded-full border border-line bg-white text-navy",
        "shadow-[0_14px_30px_-14px_rgb(2_42_82/0.55)] transition-[opacity,transform] duration-300 hover:-translate-y-0.5 hover:border-navy",
        show ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0",
      )}>
      <ArrowUp className="size-5" />
    </button>
  );
}
