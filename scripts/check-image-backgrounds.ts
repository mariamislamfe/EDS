/**
 * Checks every product and category photo once for a clean white background
 * and stores the answer in public.image_backgrounds. The storefront reads the
 * stored answer, so the browser never has to download photos to check them.
 *
 *   npm run images:backgrounds            # only photos not checked yet
 *   npm run images:backgrounds -- --all   # re-check everything
 *
 * New photos saved from the dashboard are checked automatically.
 */
import { config } from "dotenv";
import pg from "pg";
import { detectCleanBackground } from "../src/lib/image-background";

config({ path: ".env.local" });
config();

const ALL = process.argv.includes("--all");
const CONCURRENCY = 6;

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL in .env.local");
  const db = new pg.Pool({ connectionString: url, max: CONCURRENCY });

  const { rows } = await db.query<{ url: string }>(`
    select distinct u.url from (
      select url from product_images
      union all select image_url from product_variants where image_url is not null
      union all select image_url from categories where image_url is not null
    ) u
    ${ALL ? "" : "where not exists (select 1 from image_backgrounds b where b.url = u.url)"}`);
  const todo = rows.map((r) => r.url).filter((u) => /^https?:\/\//.test(u));
  console.log(`${todo.length} photo(s) to check${ALL ? " (re-checking all)" : ""}`);

  let done = 0, clean = 0, failed = 0;
  const started = Date.now();
  let next = 0;
  async function worker() {
    while (next < todo.length) {
      const src = todo[next++];
      const ok = await detectCleanBackground(src);
      if (ok === null) failed++;
      else {
        if (ok) clean++;
        await db.query(
          `insert into image_backgrounds (url, clean) values ($1, $2)
           on conflict (url) do update set clean = excluded.clean, checked_at = now()`, [src, ok]);
      }
      done++;
      if (done % 25 === 0 || done === todo.length)
        process.stdout.write(`\r  ${done}/${todo.length} checked · ${clean} clean · ${failed} unreachable`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(0)} s.${failed ? ` ${failed} photo(s) couldn't be downloaded; re-run later to retry them.` : ""}`);
  await db.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
