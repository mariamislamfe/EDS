"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { q } from "@/lib/db";
import { matchList, type ListItem } from "@/lib/list-check";
import { parseList } from "@/lib/list-parse";

export type ListResult = { ok: true; items: ListItem[] } | { ok: false; error: string };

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

/** Match every line of a customer's list to products (rules: src/lib/list-match.ts). Free: no AI service. */
export async function checkList(input: unknown): Promise<ListResult> {
  const p = z.string().max(6000).safeParse(input);
  if (!p.success) return { ok: false, error: "The list is too long — split it into two parts." };
  const lines = parseList(p.data);
  if (!lines.length) return { ok: false, error: "Write or paste at least one item." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
  if (limited(ip)) return { ok: false, error: "Too many checks in a few minutes — try again shortly." };

  const items = await matchList(lines);

  // remember what found nothing, or only something weak, so the shop can teach it the word (Dashboard → List helper)
  // (one row per term: the same word twice in one list would make the upsert fail)
  const missed = new Map<string, { sample: string; kind: string }>();
  items.forEach((it) => {
    if (it.status !== "found") missed.set(it.term.slice(0, 120), { sample: it.line, kind: it.status === "size" ? "size" : it.options.length ? "weak" : "none" });
  });
  missed.delete("");
  if (missed.size) {
    const rows = [...missed.values()];
    await q(`insert into list_misses (term_norm, sample, kind)
             select * from unnest($1::text[], $2::text[], $3::text[])
             on conflict (term_norm) do update set hits = list_misses.hits + 1, last_seen = now(), sample = excluded.sample, kind = excluded.kind`,
      [[...missed.keys()], rows.map((r) => r.sample), rows.map((r) => r.kind)]).catch((e) => console.error("[list] misses", e));
  }
  return { ok: true, items };
}
