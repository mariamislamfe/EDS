"use server";
import { z } from "zod";
import { q } from "@/lib/db";
import { matchList, type ListItem } from "@/lib/list-check";
import { parseList } from "@/lib/list-parse";
import { requireStaff } from "./auth";

type Result = { ok: true } | { ok: false; error: string };
const guard = async (fn: () => Promise<Result | void>): Promise<Result> => {
  try { await requireStaff(); } catch { return { ok: false, error: "Your session expired — sign in again." }; }
  try { return (await fn()) ?? { ok: true }; } catch (e) { console.error("[list-helper]", e); return { ok: false, error: "Couldn't save — try again." }; }
};

const Synonym = z.object({
  id: z.string().uuid().nullish(),
  alias: z.string().trim().min(2).max(120),
  kind: z.enum(["word", "product", "category"]),
  term: z.string().trim().max(120).default(""),
  target: z.string().uuid().nullish(),
  /** the line in the log this came from: it is cleared once taught */
  miss: z.string().max(200).nullish(),
}).refine((v) => (v.kind === "word" ? v.term.length >= 2 : v.target));

/** Teach the list checker a word: "بروب" means probe, or stands for one product or category. */
export async function saveSynonym(input: unknown): Promise<Result> {
  const p = Synonym.safeParse(input);
  if (!p.success) return { ok: false, error: "Fill in the word and what it means." };
  const { id, alias, kind, term, target, miss } = p.data;
  return guard(async () => {
    const taken = await q(`select 1 from list_aliases where alias_norm = list_norm($1) and ($2::uuid is null or id <> $2)`, [alias, id ?? null]);
    if (taken.length) return { ok: false, error: `“${alias}” is already in the list — edit it there.` };
    const table = kind === "product" ? "products" : "categories";
    const label = kind === "word" ? term : (await q<{ name: string }>(`select coalesce(name_en, name_ar) as name from ${table} where id = $1`, [target]))[0]?.name;
    if (!label) return { ok: false, error: "That product or category no longer exists." };
    const values = [alias, label, kind === "product" ? target : null, kind === "category" ? target : null];
    if (id) await q(`update list_aliases set alias = $1, alias_norm = list_norm($1), term = $2, product_id = $3, category_id = $4 where id = $5`, [...values, id]);
    else await q(`insert into list_aliases (alias, alias_norm, term, product_id, category_id) values ($1, list_norm($1), $2, $3, $4)`, values);
    await q(`delete from list_misses where term_norm = list_norm($1) or term_norm = $2`, [alias, miss ?? null]);
  });
}

export async function deleteAlias(id: string): Promise<Result> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Not found." };
  return guard(async () => { await q(`delete from list_aliases where id = $1`, [id]); });
}

export async function dismissMiss(termNorm: string): Promise<Result> {
  if (!z.string().min(1).max(200).safeParse(termNorm).success) return { ok: false, error: "Not found." };
  return guard(async () => { await q(`delete from list_misses where term_norm = $1`, [termNorm]); });
}

/** The dashboard's tester: exactly what a customer would get, without touching the log. */
export async function testPhrase(input: unknown): Promise<{ ok: true; items: ListItem[] } | { ok: false; error: string }> {
  try { await requireStaff(); } catch { return { ok: false, error: "Your session expired — sign in again." }; }
  const p = z.string().trim().min(1).max(500).safeParse(input);
  const lines = p.success ? parseList(p.data, 10) : [];
  if (!lines.length) return { ok: false, error: "Type an item, like “GP 25”." };
  return { ok: true, items: await matchList(lines) };
}
