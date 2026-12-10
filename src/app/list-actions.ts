"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { q } from "@/lib/db";
import { applyAliases, normalizeTerm, parseList } from "@/lib/list-parse";

export type ListOption = {
  id: string; slug: string; name: string; brand: string | null; image: string | null;
  price: number; compare_at_price: number | null; in_stock: boolean;
  /** products sold in sizes/colours: how many, and their price spread */
  variants: { count: number; min: number; max: number } | null;
  score: number;
};
export type ListItem = { line: string; qty: number; status: "found" | "close" | "missing"; options: ListOption[] };
export type ListResult = { ok: true; items: ListItem[] } | { ok: false; error: string };

const FOUND = 0.6; // at or above: a confident match; between 0.35 and this: "closest we have"

// ---- per-IP limit (per server instance): keeps scripted floods off the database ----
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 20;
}

/** Match every line of a student's list to products. Free: fuzzy text search in Postgres, no AI. */
export async function checkList(input: unknown): Promise<ListResult> {
  const p = z.string().max(6000).safeParse(input);
  if (!p.success) return { ok: false, error: "The list is too long — split it into two parts." };
  const lines = parseList(p.data);
  if (!lines.length) return { ok: false, error: "Write or paste at least one item." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
  if (limited(ip)) return { ok: false, error: "Too many checks in a few minutes — try again shortly." };

  const aliases = (await q<{ alias_norm: string; term: string }>(`select alias_norm, term from list_aliases`))
    .sort((a, b) => b.alias_norm.length - a.alias_norm.length);
  const terms = lines.map((l) => applyAliases(normalizeTerm(l.text), aliases));

  const matches = await q<{ idx: number; product_id: string; score: number }>(`select idx, product_id, score from match_list($1::text[])`, [terms]);
  const ids = [...new Set(matches.map((m) => m.product_id))];
  const products = ids.length ? await q<Omit<ListOption, "variants" | "score"> & { vcount: number | null; vmin: number | null; vmax: number | null }>(
    `select c.id, c.slug, coalesce(c.name_en, c.name_ar) as name, c.brand_name as brand, c.image_url as image,
            c.price::float8 as price, c.compare_at_price::float8 as compare_at_price, c.in_stock,
            v.n as vcount, v.lo::float8 as vmin, v.hi::float8 as vmax
       from catalog_products c
       left join lateral (select count(*)::int n, min(price) lo, max(price) hi from product_variants
                           where product_id = c.id and is_active) v on c.has_variants
      where c.id = any($1::uuid[])`, [ids]) : [];
  const byId = new Map(products.map((r) => [r.id, r]));

  const items: ListItem[] = lines.map((l, i) => {
    const options = matches.filter((m) => m.idx === i + 1).flatMap((m) => {
      const r = byId.get(m.product_id);
      if (!r) return [];
      const { vcount, vmin, vmax, ...rest } = r;
      return [{ ...rest, score: Number(m.score), variants: vcount && vcount > 1 ? { count: vcount, min: Number(vmin), max: Number(vmax) } : null }];
    });
    const best = options[0]?.score ?? 0;
    // a confident match keeps only options that are nearly as good; a loose one shows what's closest
    const shown = best >= FOUND ? options.filter((o) => o.score >= best - 0.2) : options;
    return { line: l.text, qty: l.qty, status: best >= FOUND ? "found" : shown.length ? "close" : "missing", options: shown.slice(0, 5) };
  });

  // remember what nobody matched, so the shop can teach it the word (Dashboard → List helper)
  // (one row per term: the same word twice in one list would make the upsert fail)
  const missed = new Map<string, string>();
  items.forEach((it, i) => { if (it.status === "missing") missed.set(terms[i].slice(0, 120), it.line); });
  if (missed.size) {
    await q(`insert into list_misses (term_norm, sample)
             select * from unnest($1::text[], $2::text[])
             on conflict (term_norm) do update set hits = list_misses.hits + 1, last_seen = now(), sample = excluded.sample`,
      [[...missed.keys()], [...missed.values()]]).catch((e) => console.error("[list] misses", e));
  }
  return { ok: true, items };
}
