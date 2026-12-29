/**
 * Matches one line of a customer's list ("File K 10", "GP 25", "بروب ×2") to products.
 * Pure functions over a small in-memory index of the catalogue, so they are fast and testable
 * (tests/list-match.test.ts). No AI service.
 *
 *   line → quantity, size, taper and words → the shop's synonyms → products that carry those words
 *        → of those, the ones that really come in the requested size.
 */
import { normalizeTerm, type ParsedLine } from "./list-parse";

export type IndexVariant = { id: string; options: Record<string, string>; price: number; compare_at_price: number | null; in_stock: boolean };
export type IndexProduct = {
  id: string; slug: string; name: string; name_ar: string | null; brand: string | null; image: string | null;
  price: number; compare_at_price: number | null; in_stock: boolean; sales: number;
  option_names: string[]; variants: IndexVariant[]; categories: string[];
};
export type Synonym = { alias_norm: string; term: string; product_id?: string | null; category_id?: string | null };

export type MatchStatus = "found" | "size" | "missing";
export type Candidate = { product: IndexProduct; score: number; preselect: Record<string, string>; note: string | null };
export type LineMatch = {
  qty: number; size: string | null; status: MatchStatus;
  /** index of the option chosen for the customer; null = nothing is chosen for them */
  pick: number | null;
  options: Candidate[];
};

const FOUND = 0.75;   // share of the line's meaning a product must carry to count as a match
const SUGGEST = 0.4;  // below FOUND but above this: only a suggestion

// words customers wrap around the item
const STOP = new Set(("the a an of for and with or please need want i some size sizes no number num qty pcs pc piece pieces dental " +
  "عايز عاوز عايزه عاوزه محتاج محتاجه كنت اشتري ممكن لو سمحت من في مع و مقاس مقاسات رقم عدد حجم قطعه قطع").split(" "));

const CANON: Record<string, string> = {
  // letter sizes
  small: "sz-s", s: "sz-s", "صغير": "sz-s", "سمول": "sz-s", medium: "sz-m", m: "sz-m", "وسط": "sz-m", "ميديم": "sz-m",
  large: "sz-l", l: "sz-l", "كبير": "sz-l", "لارج": "sz-l", xl: "sz-xl", xxl: "sz-xxl",
  // colours
  black: "c-black", "اسود": "c-black", "اسوده": "c-black", "سوداء": "c-black", blue: "c-blue", "ازرق": "c-blue", "زرقاء": "c-blue",
  pink: "c-pink", "بينك": "c-pink", "وردي": "c-pink", "بمبي": "c-pink", red: "c-red", "احمر": "c-red", yellow: "c-yellow", "اصفر": "c-yellow",
  green: "c-green", "اخضر": "c-green", white: "c-white", "ابيض": "c-white", navy: "c-navy", "كحلي": "c-navy",
};
const isAttribute = (t: string) => /^(sz|c)-/.test(t) || /%$/.test(t);

const stem = (t: string) => {
  if (!/^[a-z]+$/.test(t) || t.length < 4) return t;
  if (/(?:x|ch|sh|ss)es$/.test(t)) return t.slice(0, -2);
  return /[^s]s$/.test(t) ? t.slice(0, -1) : t;
};

/** lower case, one Arabic form, punctuation to spaces, "K-File"/"10K" split, "x-ray" kept as one word */
export function clean(s: string) {
  return ` ${normalizeTerm(s)} `
    .replace(/(\d)\s*mm\b/g, "$1mm")
    .replace(/\bx[\s-]?rays?\b/g, "xray")
    .replace(/[^\p{L}\p{N}.%#/]+/gu, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/\b(\d{1,3})\s*([kh])\b/g, "$2 $1").replace(/\b([kh])(\d{1,3})\b/g, "$1 $2")
    .replace(/\b([kh])\s?files?\b/g, "$1 file").replace(/\bfiles?\s+([kh])\b/g, "$1 file")
    .replace(/\bg\s+p\b/g, "gp")
    .replace(/\s+/g, " ").trim();
}

const tokens = (s: string) => s.split(/[\s/]+/).map((t) => t.replace(/^#/, "")).filter(Boolean)
  .map((t) => CANON[t] ?? stem(t)).filter((t) => !STOP.has(t));

/** whole-phrase synonyms, longest first; a synonym tied to a product or category becomes a marker word */
export function applySynonyms(text: string, synonyms: Synonym[]) {
  const swap = (s: string) => {
    let t = ` ${s} `;
    for (const a of synonyms) {
      const needle = ` ${clean(a.alias_norm)} `;
      if (needle.length < 4 || !t.includes(needle)) continue;
      const to = a.product_id ? `product:${a.product_id}` : a.category_id ? `category:${a.category_id}` : clean(a.term);
      t = t.split(needle).join(` ${to} `);
    }
    return t;
  };
  return swap(swap(text).replace(/ ال(?=[^\s]{3,})/g, " ")).replace(/\s+/g, " ").trim();
}
const sortSynonyms = (s: Synonym[]) => [...s].sort((a, b) => b.alias_norm.length - a.alias_norm.length);

/** edit distance with swapped neighbours, capped */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], prev2[j - 2] + 1);
    }
    prev2 = prev; prev = row;
  }
  return prev[b.length];
}
const slack = (w: string) => (w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0);

type Doc = { p: IndexProduct; words: Set<string>; name: Set<string>; numbers: Set<string> };
export type Matcher = { docs: Doc[]; idf: Map<string, number>; synonyms: Synonym[]; oneWord: { key: string; to: string }[] };

export function buildMatcher(products: IndexProduct[], synonyms: Synonym[]): Matcher {
  const sorted = sortSynonyms(synonyms);
  const words = sorted.filter((a) => !a.product_id && !a.category_id);
  const docs = products.map((p): Doc => {
    const text = `${p.name} ${p.name_ar ?? ""}`;
    const brand = new Set(tokens(clean(p.brand ?? "")));
    // the name's own words: the brand and measurements say nothing about what the thing is
    const name = new Set(tokens(applySynonyms(clean(text), words)).filter((w) => !brand.has(w) && !/^\d/.test(w)));
    const extra = [clean(text), clean(p.brand ?? ""), ...p.variants.flatMap((v) => Object.values(v.options).map(clean))].flatMap(tokens);
    return {
      p, name, words: new Set([...name, ...extra, `product:${p.id}`, ...p.categories.map((c) => `category:${c}`)]),
      numbers: new Set((normalizeTerm(text).match(/\d+(?:\.\d+)?/g) ?? [])),
    };
  });
  const df = new Map<string, number>();
  docs.forEach((d) => d.words.forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));
  const idf = new Map([...df].map(([w, n]) => [w, Math.log(1 + docs.length / n)]));
  const oneWord = sorted.flatMap((a) => { const k = clean(a.alias_norm); return k.includes(" ") || k.length < 4 ? [] : [{ key: k, to: applySynonyms(k, [a]) }]; });
  return { docs, idf, synonyms: sorted, oneWord };
}

type Query = { words: string[]; size: string | null; explicit: boolean; taper: string | null; lead: number | null };

function readQuery(text: string, m: Matcher): Query {
  let s = ` ${clean(text)} `;
  let taper: string | null = null, size: string | null = null, explicit = false, lead: number | null = null;
  const take = (re: RegExp, fn: (g: RegExpMatchArray) => void) => { const g = s.match(re); if (g) { fn(g); s = s.replace(re, " "); } };
  take(/ #?(\d{2,3})\s*\/\s*0?\.?0?([2468])%? /, (g) => { size = g[1]; taper = `${g[2]}%`; });
  if (!taper) take(/ 0?([2468])\s?% /, (g) => { taper = `${g[1]}%`; });
  if (!taper) take(/ 0?\.0([2468]) /, (g) => { taper = `${g[1]}%`; });
  if (!size) take(/ (?:#|size |no |number |مقاس |رقم )\s*#?(\d{1,3}(?:\.\d)?) /, (g) => { size = g[1]; explicit = true; });
  if (!size) take(/ #(\d{1,3}(?:\.\d)?) /, (g) => { size = g[1]; explicit = true; });
  if (!size) {
    const first = s.match(/^ (\d{1,2}) (?=\D)/);
    take(/ (\d{1,3}(?:\.\d)?) /, (g) => { size = g[1]; });
    if (first && first[1] === size) lead = Number(size);
  }
  s = applySynonyms(s.replace(/\s+/g, " ").trim(), m.synonyms);
  let words: string[] = tokens(s);
  if (words.length && words.every((w) => w === "k" || w === "h")) words = [...words, "file"]; // "10 K"
  // a word neither the catalogue nor the synonyms know: try the nearest synonym ("كيورت" → curette)
  words = words.flatMap((w) => {
    if (m.idf.has(w) || w.includes(":") || w.length < 4) return [w];
    const near = m.oneWord.map((a) => ({ a, d: distance(w, a.key, 1) })).filter((x) => x.d <= 1 && Math.min(w.length, x.a.key.length) >= 4)
      .sort((x, y) => x.d - y.d)[0];
    return near && !/^[a-z]{1,4}$/.test(w) ? tokens(near.a.to) : [w];
  });
  return { words: [...new Set(words)], size, explicit, taper, lead };
}

/** the sizes a value stands for: "#25" → exactly 25; "#15-40" → an assorted pack from 15 to 40 */
function readSize(value: string): { exact: string } | { from: number; to: number } | null {
  const v = normalizeTerm(value);
  const range = v.match(/#?\s*(\d{1,3})\s*-\s*#?(\d{1,3})/);
  if (range) return { from: Number(range[1]), to: Number(range[2]) };
  const one = v.match(/^(?:#|no\.?|size|مقاس)?\s*#?(\d{1,3}(?:\.\d)?)(?:\s*(?:l|سم|inch|holes))?$/);
  return one ? { exact: one[1] } : null;
}
const NOT_A_SIZE = /taper|length|لون|طلب|عدد|كميه|material|ماتيريال/;
const sizeOption = (p: IndexProduct) => {
  const names = [...new Set(p.variants.flatMap((v) => Object.keys(v.options)))].filter((n) => !NOT_A_SIZE.test(normalizeTerm(n)));
  return names.find((n) => p.variants.some((v) => v.options[n] && readSize(v.options[n]))) ?? null;
};

/** options that follow from the line: the size, the taper, a colour, and anything with a single possible value */
function preselect(p: IndexProduct, query: Query, sizeName: string | null, sizeValue: string | null) {
  const sel: Record<string, string> = {};
  if (sizeName && sizeValue) sel[sizeName] = sizeValue;
  const names = [...new Set(p.variants.flatMap((v) => Object.keys(v.options)))];
  const left = () => p.variants.filter((v) => Object.entries(sel).every(([k, x]) => v.options[k] === x));
  for (const n of names) {
    if (sel[n]) continue;
    const values = [...new Set(left().map((v) => v.options[n]).filter(Boolean))];
    const asked = values.filter((x) => (query.taper && normalizeTerm(x) === query.taper) ||
      tokens(clean(x)).some((t) => (isAttribute(t) || t.length > 3 || /^[a-d]\d$/.test(t)) && query.words.includes(t)));
    if (asked.length === 1) sel[n] = asked[0];
  }
  for (const n of names) {
    const values = [...new Set(left().map((v) => v.options[n]).filter(Boolean))];
    if (!sel[n] && values.length === 1) sel[n] = values[0];
  }
  return sel;
}

const lowest = (p: IndexProduct) => (p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : p.price);

export function matchLine(line: Pick<ParsedLine, "text" | "qty">, m: Matcher, max = 6): LineMatch {
  const query = readQuery(line.text, m);
  const none: LineMatch = { qty: line.qty, size: query.size, status: "missing", pick: null, options: [] };
  if (!query.words.length) return none;

  const rare = Math.log(1 + m.docs.length);
  const weight = (w: string) => (w.includes(":") ? 3 * rare : (m.idf.get(w) ?? rare));
  // spelling slips: which catalogue words an unknown word may stand for
  const near = new Map(query.words.filter((w) => !m.idf.has(w) && !w.includes(":") && !isAttribute(w)).map((w) =>
    [w, new Set([...m.idf.keys()].filter((k) => !k.includes(":") && slack(w) > 0 && k.length >= 4 && k[0] === w[0] && distance(w, k, slack(w)) <= slack(w)))]));
  const things = query.words.filter((w) => !isAttribute(w));
  const total = query.words.reduce((n, w) => n + weight(w), 0);

  const scored = m.docs.map((d) => {
    let got = 0; const hit = new Set<string>();
    for (const w of query.words) {
      if (d.words.has(w)) { got += weight(w); hit.add(w); continue; }
      const alt = near.get(w) && [...near.get(w)!].find((k) => d.words.has(k));
      if (alt) { got += weight(w) * 0.9; hit.add(alt); }
    }
    const recall = things.length && ![...hit].some((h) => !isAttribute(h)) ? 0 : got / total;
    const precision = d.name.size ? [...d.name].filter((w) => hit.has(w)).length / d.name.size : 0;
    return { d, recall, score: 0.8 * recall + 0.2 * precision };
  }).filter((x) => x.recall >= SUGGEST).sort((a, b) => b.score - a.score || Number(b.d.p.in_stock) - Number(a.d.p.in_stock) || b.d.p.sales - a.d.p.sales);
  if (!scored.length) return none;

  const bestRecall = Math.max(...scored.map((x) => x.recall));
  const plain = (x: (typeof scored)[number], note: string | null = null): Candidate => ({ product: x.d.p, score: x.score, preselect: preselect(x.d.p, query, null, null), note });
  if (bestRecall < FOUND) return { ...none, options: scored.slice(0, 3).map((x) => plain(x)) };

  const good = scored.filter((x) => x.recall >= Math.max(FOUND, bestRecall - 0.05));
  const choose = (list: Candidate[], slackness: number) => {
    // the closest names first; among equally close ones, in stock and then the lowest price
    const top = Math.max(...list.map((c) => c.score));
    const price = (c: Candidate) => {
      const v = c.product.variants.filter((x) => Object.entries(c.preselect).every(([k, y]) => x.options[k] === y));
      return v.length ? Math.min(...v.map((x) => x.price)) : lowest(c.product);
    };
    const best = list.filter((c) => c.score >= top - slackness).sort((a, b) => Number(b.product.in_stock) - Number(a.product.in_stock) || price(a) - price(b))[0];
    return list.indexOf(best);
  };
  const found = (list: Candidate[], qty = line.qty, slackness = 0.02): LineMatch => {
    const options = list.slice(0, max);
    return { qty, size: query.size, status: "found", pick: choose(options, slackness), options };
  };
  if (!query.size) return found(good.map((x) => plain(x)));

  // ---- a number was written: which of these products really come in it? ----
  const size = query.size, n = Number(size);
  const exact: Candidate[] = [], unsized: typeof good = [], other: { c: Candidate; gap: number }[] = [];
  for (const x of good) {
    const p = x.d.p, name = sizeOption(p);
    if (!name) { if (x.d.numbers.has(size)) exact.push(plain(x)); else unsized.push(x); continue; }
    const values = [...new Set(p.variants.map((v) => v.options[name]).filter(Boolean))].map((v) => ({ v, r: readSize(v) }));
    const hit = values.find(({ r }) => r && "exact" in r && r.exact === size);
    if (hit) { exact.push({ product: p, score: x.score, preselect: preselect(p, query, name, hit.v), note: null }); continue; }
    const pack = values.find(({ r }) => r && "from" in r && n >= r.from && n <= r.to);
    const gaps = values.flatMap(({ v, r }) => (r ? [{ v, gap: "exact" in r ? Math.abs(Number(r.exact) - n) : Math.min(Math.abs(r.from - n), Math.abs(r.to - n)) }] : [])).sort((a, b) => a.gap - b.gap);
    other.push(pack
      ? { c: { product: p, score: x.score, preselect: {}, note: `Size ${size} comes in the ${pack.v.replace("#", "")} assorted pack` }, gap: -1 }
      : { c: { product: p, score: x.score, preselect: {}, note: gaps[0] ? `Nearest size: ${gaps[0].v.replace("#", "")}` : null }, gap: gaps[0]?.gap ?? 999 });
  }
  // sold in the size that was asked for = the same kind of thing, so the price decides
  if (exact.length) return found(exact, line.qty, 0.15);
  // "2 mirrors": a small leading number on something without that size is a quantity
  if (query.lead && query.lead <= 20 && !query.explicit) return { ...found(good.map((x) => plain(x)), query.lead), size: null };
  if (unsized.length) return found(unsized.map((x) => plain(x, "One size only")));
  other.sort((a, b) => a.gap - b.gap || b.c.score - a.c.score);
  return { ...none, status: "size", options: other.slice(0, max).map((o) => o.c) };
}
