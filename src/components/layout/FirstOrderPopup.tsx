"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FirstOrderOffer } from "@/lib/types";

const KEY = "eds_offer_seen_v1";
const QUIET_DAYS = 14;
const DELAY_MS = 3500;
/** places where a popup would get in the way */
const QUIET = /^\/(account|checkout|order|cart|track)(\/|$)/;

/**
 * The first-order offer, shown once to a new visitor (Admin → Offers & coupons). The button leads
 * to sign-up: the discount itself is given by the server, to the first order of an account.
 */
export function FirstOrderPopup({ offer }: { offer: FirstOrderOffer }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const quiet = QUIET.test(path);

  useEffect(() => {
    if (quiet) return;
    try { if (Date.now() - Number(localStorage.getItem(KEY) ?? 0) < QUIET_DAYS * 86400_000) return; } catch { return; }
    let off = false;
    const t = window.setTimeout(async () => {
      // for people without an account only
      const signedIn = await fetch("/api/me").then((r) => r.json()).then((r) => r.signedIn !== false, () => true);
      if (!off && !signedIn) setOpen(true);
    }, DELAY_MS);
    return () => { off = true; window.clearTimeout(t); };
  }, [quiet]);

  const close = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>("a[href],button")];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = overflow; before?.focus?.(); };
  }, [open]);

  if (!open || quiet) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto p-4">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={close} className="offer-shade fixed inset-0 bg-navy-deep/55" />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="offer-title" tabIndex={-1}
        className="offer-pop relative grid w-full max-w-3xl overflow-hidden rounded-[1.5rem] bg-white shadow-2xl outline-none sm:grid-cols-[1fr_1.1fr]">
        <div className="relative h-40 bg-aqua sm:h-auto sm:min-h-[21rem]">
          <Image src={offer.image_url || "/home/landing/hero-hd.webp"} alt="" fill sizes="(min-width:640px) 22rem, 92vw" className="object-cover object-[62%_50%]" />
        </div>
        <div className="flex flex-col justify-center px-6 pb-8 pt-7 text-center sm:px-9 sm:py-12">
          <h2 id="offer-title" className="text-[clamp(1.6rem,3.4vw,2.1rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-navy-deep [overflow-wrap:anywhere]">{offer.title_en}</h2>
          {offer.text_en && <p className="mt-3 text-[0.98rem] leading-relaxed text-muted">{offer.text_en}</p>}
          <Link href="/account" onClick={close} className="btn btn-primary mt-6 h-12 w-full">{offer.button_en || "Create my account"}</Link>
          <button type="button" onClick={close} className="mt-1 min-h-11 text-sm text-muted hover:text-navy">No, thanks</button>
        </div>
        <button type="button" onClick={close} aria-label="Close" className="absolute end-3 top-3 grid size-11 place-items-center rounded-full border border-line bg-white text-navy-deep transition-colors hover:bg-navy hover:text-white">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
