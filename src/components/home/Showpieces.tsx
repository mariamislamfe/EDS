import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type ShowProduct = { slug: string; name: string; price: number; image: string | null };

/* ------------------------------------------------------------------ */
/* Brands: fanned cards (each with the brand's best seller)             */
/* ------------------------------------------------------------------ */
export type FanBrand = { slug: string; name: string; count: number; product: ShowProduct | null };
const FAN = [
  { bg: "linear-gradient(160deg,#0a3a6b,#022a52)", dark: true },
  { bg: "linear-gradient(160deg,#eef7f8,#d6ecee)", dark: false },
  { bg: "linear-gradient(160deg,#65c2c7,#2f9ea6)", dark: true },
  { bg: "linear-gradient(160deg,#f6f8fa,#e2e9ef)", dark: false },
  { bg: "linear-gradient(160deg,#043d74,#021c38)", dark: true },
];

export function BrandFan({ brands }: { brands: FanBrand[] }) {
  const list = brands.slice(0, 5);
  if (list.length < 3) return null;
  const mid = (list.length - 1) / 2;
  return (
    <ul className="relative mx-auto mb-10 mt-6 flex h-[19rem] max-w-6xl items-center justify-center sm:mb-14 sm:h-[24rem]" data-reveal>
      {list.map((b, k) => {
        const off = k - mid;
        const style = FAN[k % FAN.length];
        return (
          <li key={b.slug} className={cn("absolute", Math.abs(off) > 1 && "max-sm:hidden")}
            style={{ zIndex: 20 - Math.abs(off) * 3 }}>
            <Link href={`/shop/browse?brand=${b.slug}`}
              className="fan-card group flex aspect-[3/4] w-[7.75rem] flex-col rounded-2xl p-3 shadow-[0_34px_60px_-34px_rgb(2_28_56/0.75)] ring-1 ring-black/5 transition-[transform,box-shadow] duration-700 ease-[var(--ease-out-soft)] hover:shadow-[0_50px_80px_-36px_rgb(2_28_56/0.85)] sm:w-[13.5rem] sm:p-4"
              style={{ background: style.bg, ["--o" as string]: off, ["--a" as string]: Math.abs(off) }}>
              <span className={cn("flex items-center justify-between text-[0.74rem] font-medium tracking-[-0.01em]", style.dark ? "text-white/75" : "text-teal-strong")}>
                <span>{b.count} products</span>
                <ArrowUpRight className="size-4 transition-transform duration-500 group-hover:rotate-45" />
              </span>
              <span className="relative mt-3 block flex-1 overflow-hidden rounded-xl bg-white">
                {b.product?.image && (
                  <Image src={b.product.image} alt="" fill sizes="(min-width:640px) 200px, 130px"
                    className="object-contain p-[12%] transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.07]" />
                )}
              </span>
              <span className={cn("mt-3 block truncate text-lg font-semibold leading-none tracking-[-0.045em] sm:text-[1.65rem]", style.dark ? "text-white" : "text-navy-deep")}>{b.name}</span>
              {b.product && <span className={cn("mt-1 block truncate text-[0.7rem] sm:text-xs", style.dark ? "text-white/60" : "text-muted")}>{b.product.name}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
