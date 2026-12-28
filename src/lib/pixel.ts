"use client";

type Fbq = ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; callMethod?: (...a: unknown[]) => void; push?: unknown; version?: string };
export type Ttq = { page: () => void; track: (event: string, params?: Record<string, unknown>, opts?: { event_id?: string }) => void };
declare global {
  interface Window { fbq?: Fbq; _fbq?: Fbq; ttq?: Ttq }
}

/** TikTok's names where they differ from Meta's. */
const TIKTOK: Record<string, string> = { Purchase: "CompletePayment" };

/** Sends one event to every pixel that is set up (<Pixels>); does nothing when none is. */
export function trackPixel(event: string, params: Record<string, unknown> = {}, opts?: { eventID?: string }) {
  if (typeof window === "undefined") return;
  if (window.fbq) {
    if (opts?.eventID) window.fbq("track", event, params, { eventID: opts.eventID });
    else window.fbq("track", event, params);
  }
  if (window.ttq) {
    if (event === "PageView") window.ttq.page();
    else {
      const { content_ids, content_type, content_name, value, currency } = params as { content_ids?: string[]; content_type?: string; content_name?: string; value?: number; currency?: string };
      window.ttq.track(TIKTOK[event] ?? event, {
        contents: (content_ids ?? []).map((id) => ({ content_id: id, content_type: content_type ?? "product", content_name })), content_type: content_type ?? "product", value, currency,
      }, opts?.eventID ? { event_id: opts.eventID } : undefined);
    }
  }
}
