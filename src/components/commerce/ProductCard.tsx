import Image from "next/image";
import Link from "next/link";
import type { CatalogProduct } from "@/lib/types";
import { formatPrice, pick, type Dictionary, type Locale } from "@/lib/i18n";
import { cn, discountPercent } from "@/lib/utils";
import { WishlistButton } from "./WishlistButton";
import { CardAdd } from "./CardActions";

/**
 * The one product card of the store (shop, students, dentists, clinic, best sellers,
 * offers, search, saved, related). The photo owns the whole tile: only the corner
 * controls sit on it, never text or a panel. Name, price and brand are below it.
 * Works in server and client trees: the interactive parts are client islands.
 */
export function ProductCard({ product: p, locale, t, priority = false, className }: {
  product: CatalogProduct;
  locale: Locale;
  t: Dictionary;
  priority?: boolean;
  className?: string;
}) {
  const name = pick(locale, p.name_en, p.name_ar);
  const pct = discountPercent(p.price, p.compare_at_price);
  const href = `/products/${encodeURIComponent(p.slug)}`;
  const sizes = "(min-width:1280px) 18vw, (min-width:768px) 26vw, 46vw";
  // "#s" marks an imported photo that is already small: served as it is, it uses no image optimisation quota
  const asIs = (url: string) => url.endsWith("#s");
  const second = p.brand_name ?? p.product_type;

  return (
    <article className={cn("group flex h-full flex-col", className)}>
      <div className="product-tile relative isolate aspect-square overflow-hidden rounded-[1.25rem]">
        <Link href={href} prefetch={false} className="absolute inset-0 z-0" aria-label={name} tabIndex={-1}>
          <span className="absolute inset-[9%]">
            {p.image_url ? (
              <>
                <Image src={p.image_url} alt="" fill priority={priority} sizes={sizes} unoptimized={asIs(p.image_url)}
                  className={cn("cutout object-contain transition-[transform,opacity] duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]", !p.in_stock && "opacity-60", p.image_url_2 && "md:group-hover:opacity-0")} />
                {p.image_url_2 && (
                  <Image src={p.image_url_2} alt="" aria-hidden fill loading="lazy" sizes={sizes} unoptimized={asIs(p.image_url_2)}
                    className="cutout hidden object-contain opacity-0 transition-opacity duration-700 md:block md:group-hover:opacity-100" />
                )}
              </>
            ) : (
              <span className="grid h-full place-items-center">
                <Image src="/brand/eds-mark.png" alt="" width={48} height={48} className="opacity-25 grayscale" />
              </span>
            )}
          </span>
        </Link>
        {pct > 0 && (
          <span className="pointer-events-none absolute start-2.5 top-2.5 rounded-full bg-navy px-2 py-0.5 text-[0.7rem] font-semibold tabular-nums text-white" dir="ltr">−{pct}%</span>
        )}
        <WishlistButton productId={p.id} className="absolute end-1 top-1 size-11 bg-transparent shadow-none backdrop-blur-none hover:bg-white/80" />
        <CardAdd product={p} className="absolute bottom-1 end-1" />
      </div>

      <div className="flex flex-1 flex-col px-1 pt-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <h3 className="min-w-0 font-sans text-[0.82rem] font-medium leading-snug tracking-[-0.01em] text-navy-deep sm:text-[0.9rem]">
            <Link href={href} prefetch={false} title={name} className="line-clamp-2 [overflow-wrap:anywhere] hover:text-teal-strong">{name}</Link>
          </h3>
          <p className="shrink-0 text-end leading-tight" dir="ltr">
            {p.has_variants && <span className="block text-[0.68rem] text-muted">{t.common.from}</span>}
            <span className="block whitespace-nowrap text-[0.85rem] font-semibold tabular-nums text-navy sm:text-[0.92rem]">{formatPrice(p.price, locale)}</span>
            {pct > 0 && <s className="block whitespace-nowrap text-[0.72rem] tabular-nums text-muted decoration-1">{formatPrice(p.compare_at_price!, locale)}</s>}
          </p>
        </div>
        {(second || !p.in_stock) && (
          <p className="mt-0.5 truncate text-[0.76rem] text-muted">
            {!p.in_stock && <span className="font-medium text-danger">{t.common.outOfStock}{second ? " · " : ""}</span>}{second}
          </p>
        )}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-2.5" aria-hidden>
      <div className="skeleton aspect-square rounded-[1.25rem]" />
      <div className="skeleton h-4 w-3/4" />
      <div className="skeleton h-3 w-2/5" />
    </div>
  );
}
