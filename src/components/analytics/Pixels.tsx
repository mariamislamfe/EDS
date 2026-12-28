"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { trackPixel, type Ttq } from "@/lib/pixel";

const addScript = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); };

function loadMeta(ids: string[]) {
  const w = window;
  if (!w.fbq) {
    const n = function (...args: unknown[]) { if (n.callMethod) n.callMethod(...args); else n.queue!.push(args); } as NonNullable<Window["fbq"]>;
    n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    w.fbq = n; w._fbq = n;
    addScript("https://connect.facebook.net/en_US/fbevents.js");
  }
  ids.forEach((id) => w.fbq!("init", id));
}

/** TikTok's base code: calls are queued on `ttq` until its script arrives. */
function loadTikTok(ids: string[]) {
  const w = window as Window & { TiktokAnalyticsObject?: string };
  if (w.ttq) return;
  w.TiktokAnalyticsObject = "ttq";
  const methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
  const queue = () => { const a = [] as unknown as unknown[] & Record<string, unknown>; methods.forEach((m) => { a[m] = (...args: unknown[]) => { a.push([m, ...args]); }; }); return a; };
  const t = queue(), url = "https://analytics.tiktok.com/i18n/pixel/events.js";
  const inst: Record<string, unknown> = {}, times: Record<string, number> = {}, opts: Record<string, unknown> = {};
  Object.assign(t, { methods, _i: inst, _t: times, _o: opts, instance: (id: string) => inst[id] });
  w.ttq = t as unknown as Ttq;
  ids.forEach((id) => {
    const a = queue(); a._u = url; inst[id] = a; times[id] = Date.now(); opts[id] = {};
    addScript(`${url}?sdkid=${encodeURIComponent(id)}&lib=ttq`);
  });
}

/**
 * Meta and TikTok pixels for the storefront. Each script loads (after the page is interactive) only when an ID of its kind is
 * set in Settings. Sends the page view on every route change and AddToCart; checkout sends InitiateCheckout and the purchase.
 */
export function Pixels({ meta, tiktok }: { meta: string[]; tiktok: string[] }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const metaKey = meta.join(","), tiktokKey = tiktok.join(",");

  useEffect(() => { if (metaKey) loadMeta(metaKey.split(",")); }, [metaKey]);
  useEffect(() => { if (tiktokKey) loadTikTok(tiktokKey.split(",")); }, [tiktokKey]);
  useEffect(() => { trackPixel("PageView"); }, [pathname, search, metaKey, tiktokKey]);
  useEffect(() => {
    const onAdd = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; type?: string; price?: number; qty?: number; name?: string }>).detail ?? {};
      trackPixel("AddToCart", {
        content_ids: d.id ? [d.id] : [], content_type: d.type === "bundle" ? "product_group" : "product",
        content_name: d.name, value: (d.price ?? 0) * (d.qty ?? 1), currency: "EGP",
      });
    };
    window.addEventListener("eds:cart-added", onAdd);
    return () => window.removeEventListener("eds:cart-added", onAdd);
  }, []);
  return null;
}
