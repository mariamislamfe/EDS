"use client";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import type { CatalogProduct } from "@/lib/types";
import { useI18n } from "@/lib/i18n/client";
import { cart } from "@/lib/store";
import { cn } from "@/lib/utils";

export function openQuickView(slug: string) {
  window.dispatchEvent(new CustomEvent("eds:quick-view", { detail: { slug } }));
}

/** The + on a product card: adds the product, or opens its options when it has any. Hidden when out of stock. */
export function CardAdd({ product: p, className }: { product: CatalogProduct; className?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  if (!p.in_stock) return null;

  const add = () => {
    cart.add({
      type: "product", id: p.id, variantId: null,
      snapshot: { slug: p.slug, name_en: p.name_en, name_ar: p.name_ar, image: p.image_url, price: p.price },
    });
    setDone(true);
    setTimeout(() => setDone(false), 1400);
  };
  const label = p.has_variants ? t.common.selectOptions : done ? t.common.added : t.common.addToCart;
  return (
    // a 44 px touch target around a smaller round button
    <button type="button" onClick={p.has_variants ? () => openQuickView(p.slug) : add} title={label}
      aria-label={`${label}: ${p.name_en ?? p.name_ar}`} className={cn("group/add z-10 grid size-11 place-items-center rounded-full", className)}>
      <span className="grid size-8 place-items-center rounded-full bg-white text-navy shadow-[0_4px_14px_-6px_rgb(2_42_82/0.5)] transition-[background-color,color,transform] group-hover/add:bg-navy group-hover/add:text-white group-active/add:scale-90 sm:size-9">
        {done ? <Check className="size-4" /> : <Plus className="size-[1.1rem]" strokeWidth={2} />}
      </span>
    </button>
  );
}
