"use server";
import { z } from "zod";
import { q } from "@/lib/db";
import { requireStaff } from "./auth";

type Result = { ok: true } | { ok: false; error: string };
const guard = async (fn: () => Promise<void>): Promise<Result> => {
  try { await requireStaff(); } catch { return { ok: false, error: "Your session expired — sign in again." }; }
  try { await fn(); return { ok: true }; } catch (e) { console.error("[list-helper]", e); return { ok: false, error: "Couldn't save — try again." }; }
};

/** Teach the list checker a word: "مراية" means "mirror". Clears the matching unmatched line. */
export async function saveAlias(input: unknown): Promise<Result> {
  const p = z.object({ alias: z.string().trim().min(2).max(120), term: z.string().trim().min(2).max(120) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Fill in both the word and what it means." };
  return guard(async () => {
    await q(`insert into list_aliases (alias, alias_norm, term) values ($1, list_norm($1), $2)
             on conflict (alias_norm) do update set term = excluded.term, alias = excluded.alias`, [p.data.alias, p.data.term]);
    await q(`delete from list_misses where term_norm = list_norm($1)`, [p.data.alias]);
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
