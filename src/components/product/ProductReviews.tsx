import { Star } from "lucide-react";
import type { ProductReview } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/**
 * Feedback left by customers who ordered this product (rated from their order page
 * once it was delivered). The cards drift across in a loop and pause under the
 * pointer; with a single review, or under reduced motion, they simply sit in a row.
 */
export function ProductReviews({ reviews, count, average }: { reviews: ProductReview[]; count: number; average: number | null }) {
  if (!reviews.length || average == null) return null;
  const moving = reviews.length > 1;
  // repeat the list so each half of the track is wider than the widest screen
  const reps = moving ? Math.max(1, Math.ceil(6 / reviews.length)) : 1;
  const half = Array.from({ length: reps }, () => reviews).flat();
  const speed = `${Math.round(half.length * 7)}s`;

  return (
    <section aria-labelledby="reviews-title" className="mt-16 border-t border-line pt-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">From real orders</p>
          <h2 id="reviews-title" className="text-xl font-semibold">What customers say</h2>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted">
          <Stars value={average} />
          <span className="font-semibold text-ink" dir="ltr">{average.toFixed(1)}</span>
          <span>· {count} {count === 1 ? "review" : "reviews"}</span>
        </p>
      </div>

      {/* readers get each review once; the moving copy is decoration */}
      <ul className="sr-only">
        {reviews.map((r) => <li key={r.id}>{r.rating} out of 5 stars, {r.author_name}: {r.body}</li>)}
      </ul>
      <div aria-hidden className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)] motion-reduce:overflow-x-auto">
        <div className={cn("flex py-2", moving && "marquee")} style={moving ? ({ "--marquee-speed": speed } as React.CSSProperties) : undefined} dir="ltr">
          {(moving ? [0, 1] : [0]).map((k) => (
            <div key={k} className="flex shrink-0 gap-4 pe-4">
              {half.map((r, i) => <Card key={`${r.id}-${i}`} r={r} />)}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Card({ r }: { r: ProductReview }) {
  return (
    <figure className="flex w-[17rem] shrink-0 flex-col gap-3 rounded-2xl border border-line bg-white p-5 sm:w-[20rem]">
      <Stars value={r.rating} />
      {r.body && <blockquote className="line-clamp-5 break-words text-[0.95rem] leading-relaxed text-ink" dir="auto">{r.body}</blockquote>}
      <figcaption className="mt-auto flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-medium text-navy" dir="auto">{r.author_name}</span>
        <span className="shrink-0 text-xs text-teal-strong">Verified order</span>
      </figcaption>
    </figure>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-0.5", className)} aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative size-4">
            <Star className="absolute inset-0 size-4 text-line" fill="currentColor" strokeWidth={0} />
            {fill > 0 && (
              <span className="absolute inset-y-0 start-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className="size-4 text-amber-400" fill="currentColor" strokeWidth={0} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
