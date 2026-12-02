"use client";
import Image from "next/image";
import { Check, Star } from "lucide-react";
import { useState, useTransition } from "react";
import { submitReview } from "@/app/review-actions";
import { cn } from "@/lib/utils";

type Item = { product_id: string; name: string; image_url: string | null };

/**
 * On a delivered order: rate each product (stars + an optional comment). Saved
 * reviews appear on the product's page under "What customers say".
 */
export function RateOrder({ orderId, token, items, rated }: {
  orderId: string; token: string; items: Item[]; rated: Record<string, number>;
}) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="rate-title" className="mt-12 rounded-[1.75rem] bg-aqua p-5 sm:p-8">
      <h2 id="rate-title" className="text-xl font-semibold">How was your order?</h2>
      <p className="mt-1 text-sm text-muted">Rate what you bought — your stars and words show on the product page to help other dentists and students.</p>
      <ul className="mt-6 flex flex-col gap-3">
        {items.map((i) => <RateRow key={i.product_id} item={i} orderId={orderId} token={token} initial={rated[i.product_id] ?? 0} />)}
      </ul>
    </section>
  );
}

function RateRow({ item, orderId, token, initial }: { item: Item; orderId: string; token: string; initial: number }) {
  const [stars, setStars] = useState(initial);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState("");
  const [done, setDone] = useState(initial > 0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const shown = hover || stars;

  const send = () => start(async () => {
    setError("");
    const r = await submitReview({ orderId, token, productId: item.product_id, rating: stars, body });
    if (r.ok || r.error === "You already rated this product.") setDone(true); else setError(r.error);
  });

  return (
    <li className="rounded-2xl bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-cloud">
          {item.image_url && <Image src={item.image_url} alt="" fill sizes="48px" className="object-contain p-1" />}
        </span>
        <span className="min-w-0 flex-1 basis-40 text-sm font-medium [overflow-wrap:anywhere]">{item.name}</span>
        <span className="flex" role="radiogroup" aria-label={`Rate ${item.name}`} onPointerLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
              disabled={done || pending}
              onPointerEnter={() => !done && setHover(n)} onClick={() => setStars(n)}
              className="grid size-11 place-items-center disabled:cursor-default">
              <Star className={cn("size-6 transition-colors", n <= shown ? "text-amber-400" : "text-line")} fill="currentColor" strokeWidth={0} />
            </button>
          ))}
        </span>
      </div>
      {done ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-success"><Check className="size-4" /> Thanks — your rating is saved.</p>
      ) : stars > 0 && (
        <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (!pending) send(); }}>
          <label className="sr-only" htmlFor={`rv-${item.product_id}`}>Comment (optional)</label>
          <textarea id={`rv-${item.product_id}`} className="field min-h-11 flex-1 resize-y text-base" rows={2} maxLength={600} dir="auto"
            placeholder="What did you like? (optional)" value={body} onChange={(e) => setBody(e.target.value)} />
          <button className="btn btn-primary min-h-11 self-start" disabled={pending}>{pending ? "Saving…" : "Send rating"}</button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
    </li>
  );
}
