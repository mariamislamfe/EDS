/** Compares an export with the products already on the site. Pure, so it can be tested. */
export interface Incoming { legacy_handle: string; sku: string | null; name_en: string | null; name_ar: string | null; price: number; images: string[]; variants: { options: Record<string, string>; price: number }[] }
export interface Current { id: string; legacy_handle: string | null; slug: string; sku: string | null; name_en: string | null; name_ar: string | null; price: number; images: number; variants: number }

/** Word order, case, punctuation and spacing don't make a different product; sizes and numbers do. */
export const nameKey = (s: string | null) => (s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u0652®™]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/(\d)\s*(mm|ml|gm|g|pcs)\b/g, "$1$2").split(/[^a-z0-9\u0600-\u06ff.]+/).filter(Boolean).sort().join(" ");

export type Match = { kind: "new" } | { kind: "imported"; current: Current; changes: string[] } | { kind: "duplicate"; current: Current; why: string };

export function compare<T extends Incoming>(incoming: T[], current: Current[]): { item: T; match: Match }[] {
  const byHandle = new Map(current.filter((c) => c.legacy_handle).map((c) => [c.legacy_handle!, c]));
  const bySku = new Map(current.filter((c) => c.sku).map((c) => [c.sku!.trim().toLowerCase(), c]));
  const byName = new Map(current.flatMap((c) => [c.name_en, c.name_ar].map(nameKey).filter(Boolean).map((k) => [k, c] as const)));
  return incoming.map((item) => {
    const same = byHandle.get(item.legacy_handle);
    if (same) {
      const changes = [
        nameKey(same.name_en ?? same.name_ar) !== nameKey(item.name_en ?? item.name_ar) && `name: site "${same.name_en ?? same.name_ar}", export "${item.name_en ?? item.name_ar}"`,
        Number(same.price) !== item.price && `price: site ${same.price}, export ${item.price}`,
        same.images !== item.images.length && `photos: site ${same.images}, export ${item.images.length}`,
        same.variants !== item.variants.length && `options: site ${same.variants}, export ${item.variants.length}`,
      ].filter((x): x is string => Boolean(x));
      return { item, match: { kind: "imported", current: same, changes } };
    }
    const sku = item.sku ? bySku.get(item.sku.trim().toLowerCase()) : undefined;
    if (sku) return { item, match: { kind: "duplicate", current: sku, why: `same SKU ${item.sku}` } };
    const name = [item.name_en, item.name_ar].map(nameKey).filter(Boolean).map((k) => byName.get(k)).find(Boolean);
    return { item, match: name ? { kind: "duplicate", current: name, why: "same name" } : { kind: "new" } };
  });
}
