import "server-only";
import { createHash } from "node:crypto";
import { q } from "@/lib/db";
import { detectCleanBackground, makeCutout } from "@/lib/image-background";

export type Cutout = { src: string; width: number; height: number };

const cutoutKey = (url: string) => createHash("sha256").update(url).digest("hex").slice(0, 24);

/** Saved cut-outs (white background removed) for these photos: url → our own copy. */
export async function getCutouts(urls: string[]): Promise<Map<string, Cutout>> {
  const list = [...new Set(urls.filter(Boolean))];
  if (!list.length) return new Map();
  try {
    const rows = await q<{ source_url: string; key: string; width: number; height: number }>(
      `select source_url, key, width, height from image_cutouts where source_url = any($1::text[])`, [list]);
    return new Map(rows.map((r) => [r.source_url, { src: `/cutouts/${r.key}.webp`, width: r.width, height: r.height }]));
  } catch (e) {
    console.error("[image-cutout] lookup failed", (e as Error).message);
    return new Map();
  }
}

/**
 * Makes and saves a cut-out for each photo on a white background that has none
 * yet, so it's made once and then served from our own copy. Call inside `after()`.
 */
export async function rememberCutouts(urls: string[]) {
  const list = [...new Set(urls.filter((u) => /^https?:\/\//.test(u)))];
  if (!list.length) return;
  await rememberBackgrounds(list);
  const [clean, have] = await Promise.all([getCleanBackgrounds(list), getCutouts(list)]);
  for (const url of list.filter((u) => clean.get(u) === true && !have.has(u))) {
    const cut = await makeCutout(url);
    if (!cut) continue; // unreachable now: try again next time
    await q(
      `insert into image_cutouts (key, source_url, data, width, height) values ($1, $2, $3, $4, $5)
       on conflict (source_url) do nothing`,
      [cutoutKey(url), url, cut.data, cut.width, cut.height],
    ).catch((e) => console.error("[image-cutout] save failed", (e as Error).message));
  }
}

/** The saved cut-out's bytes, for the /cutouts route. */
export async function readCutout(key: string): Promise<Buffer | null> {
  const row = await q<{ data: Buffer }>(`select data from image_cutouts where key = $1`, [key]);
  return row[0]?.data ?? null;
}

/** Stored results for these photos (url → has a clean white background). Unknown photos are left out. */
export async function getCleanBackgrounds(urls: string[]): Promise<Map<string, boolean>> {
  const list = [...new Set(urls.filter(Boolean))];
  if (!list.length) return new Map();
  try {
    const rows = await q<{ url: string; clean: boolean }>(`select url, clean from image_backgrounds where url = any($1::text[])`, [list]);
    return new Map(rows.map((r) => [r.url, r.clean]));
  } catch (e) {
    // e.g. the migration hasn't run yet: photos simply show framed
    console.error("[image-background] lookup failed", (e as Error).message);
    return new Map();
  }
}

/**
 * Checks photos that have no stored result yet and saves the answer, so each
 * photo is downloaded and checked once. Call it inside `after()` so it never
 * delays a response.
 */
export async function rememberBackgrounds(urls: string[]) {
  const list = [...new Set(urls.filter((u) => /^https?:\/\//.test(u)))];
  if (!list.length) return;
  const known = await getCleanBackgrounds(list);
  const todo = list.filter((u) => !known.has(u));
  for (let i = 0; i < todo.length; i += 4) {
    await Promise.all(todo.slice(i, i + 4).map(async (url) => {
      const clean = await detectCleanBackground(url);
      if (clean === null) return; // unreachable now: try again next time
      await q(
        `insert into image_backgrounds (url, clean) values ($1, $2)
         on conflict (url) do update set clean = excluded.clean, checked_at = now()`,
        [url, clean],
      ).catch((e) => console.error("[image-background] save failed", (e as Error).message));
    }));
  }
}
