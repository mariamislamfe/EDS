import Image from "next/image";
import type { ClinicReview } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** What dentists say, with photos of the handover (Admin → Setup your clinic → Dentist reviews). Hidden while empty. */
export function ClinicReviews({ items }: { items: ClinicReview[] }) {
  if (!items.length) return null;
  return (
    <section id="reviews" className="container-x scroll-mt-24 py-16 lg:py-24" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="display mb-10 text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.95]">Dentists who <span className="accent text-teal-strong">opened with us.</span></h2>
      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => {
          const photos = [r.image_url, r.image_url_2, r.image_url_3].filter((u): u is string => Boolean(u));
          return (
            <li key={r.id} className="flex flex-col overflow-hidden rounded-[1.5rem] border border-line bg-white">
              {photos.length > 0 && (
                <div className={cn("grid h-64 gap-0.5", photos.length > 1 && "grid-cols-[2fr_1fr]", photos.length > 2 && "grid-rows-2")}>
                  {photos.map((src, i) => (
                    <span key={src} className={cn("relative block min-h-0", i === 0 && photos.length > 2 && "row-span-2")}>
                      <Image src={src} alt={i === 0 ? `${r.name}${r.place ? `, ${r.place}` : ""}` : ""} fill loading="lazy" sizes="(min-width:1024px) 30vw, (min-width:768px) 46vw, 92vw" className="object-cover" />
                    </span>
                  ))}
                </div>
              )}
              <blockquote className="flex flex-1 flex-col p-6">
                <p dir="auto" className="whitespace-pre-line leading-relaxed text-ink/85 [overflow-wrap:anywhere]">{r.quote}</p>
                <footer className="mt-auto pt-5"><cite className="not-italic font-semibold text-navy-deep" dir="auto">{r.name}</cite>{r.place && <span className="block text-sm text-muted" dir="auto">{r.place}</span>}</footer>
              </blockquote>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
