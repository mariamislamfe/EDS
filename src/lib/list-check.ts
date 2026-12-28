import "server-only";
import { getListIndex } from "./catalog";
import { q } from "./db";
import { buildMatcher, matchLine, type IndexVariant, type MatchStatus, type Synonym } from "./list-match";
import { normalizeTerm, type ParsedLine } from "./list-parse";

export type ListOption = {
  id: string; slug: string; name: string; brand: string | null; image: string | null;
  price: number; compare_at_price: number | null; in_stock: boolean;
  option_names: string[]; variants: IndexVariant[];
  /** the size, colour… the line already asked for */
  preselect: Record<string, string>;
  /** why this isn't exactly what was asked ("Nearest size: 40") */
  note: string | null;
};
export type ListItem = { line: string; term: string; qty: number; size: string | null; status: MatchStatus; pick: number | null; options: ListOption[] };

/** Synonyms are read fresh every time, so a change in the dashboard works on the very next list. */
export async function matchList(lines: ParsedLine[]): Promise<ListItem[]> {
  const [products, synonyms] = await Promise.all([
    getListIndex(),
    q<Synonym>(`select alias_norm, term, to_jsonb(a) ->> 'product_id' as product_id, to_jsonb(a) ->> 'category_id' as category_id from list_aliases a`),
  ]);
  const matcher = buildMatcher(products, synonyms);
  return lines.map((l) => {
    const r = matchLine(l, matcher);
    return {
      line: l.text, term: normalizeTerm(l.text), qty: r.qty, size: r.size, status: r.status, pick: r.pick,
      options: r.options.map(({ product: p, preselect, note }) => ({
        id: p.id, slug: p.slug, name: p.name, brand: p.brand, image: p.image, price: p.price, compare_at_price: p.compare_at_price, in_stock: p.in_stock,
        option_names: p.option_names?.length ? p.option_names : [...new Set(p.variants.flatMap((v) => Object.keys(v.options)))],
        variants: p.variants, preselect, note,
      })),
    };
  });
}
