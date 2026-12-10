/**
 * Copies every image still served from the old store's CDN (assets.wuiltstore.com) into
 * Neon Object Storage as WebP (max 2000 px), then points the database at the copies.
 * Only image links change — names, prices and everything else stay as they are.
 *
 *   npm run images:mirror              # dry run: counts what would be copied
 *   npm run images:mirror -- --apply   # copy + update the links
 *
 * Needs AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (+ NEON_STORAGE_BUCKET) — see README.
 * Safe to re-run: the same old link always becomes the same stored file, and failures keep the old link.
 */
import { config } from "dotenv";
import { createHash } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";
import sharp from "sharp";

config({ path: ".env.local" });
config();

const OLD = "https://assets.wuiltstore.com/";
const APPLY = process.argv.includes("--apply");
const COLUMNS: [table: string, column: string][] = [
  ["product_images", "url"],
  ["product_variants", "image_url"],
  ["order_items", "image_url"],
  ["categories", "image_url"],
  ["brands", "logo_url"],
  ["bundles", "image_url"],
  ["banners", "image_url"],
  ["specialties", "image_url"],
  ["academic_years", "hero_image_url"],
  ["year_subjects", "image_url"],
  ["testimonials", "image_url"],
  ["store_locations", "image_url"],
];

async function main() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await db.connect();

  const urls = new Set<string>();
  for (const [t, c] of COLUMNS) {
    const rows = (await db.query<{ u: string }>(`select distinct ${c} as u from ${t} where ${c} like $1`, [`${OLD}%`])).rows;
    console.log(`${t}.${c}: ${rows.length} links on the old CDN`);
    rows.forEach((r) => urls.add(r.u));
  }
  console.log(`\n${urls.size} distinct images to copy.`);
  if (!APPLY) { console.log("Dry run — add --apply to copy them."); await db.end(); return; }

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const bucket = process.env.NEON_STORAGE_BUCKET || "media";
  if (!endpoint || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    throw new Error("Set AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env.local first (README → image storage).");
  }
  const s3 = new S3Client({
    region: process.env.AWS_REGION || "us-east-2", endpoint, forcePathStyle: true, requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY },
  });

  const moved = new Map<string, string>();
  const failed: string[] = [];
  const list = [...urls];
  let done = 0;
  const worker = async () => {
    for (let src = list.shift(); src; src = list.shift()) {
      try {
        const res = await fetch(src, { signal: AbortSignal.timeout(30_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await sharp(Buffer.from(await res.arrayBuffer()), { animated: true })
          .rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 80, effort: 5 }).toBuffer();
        const key = `products/mirror/${createHash("sha1").update(src).digest("hex")}.webp`;
        await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }));
        moved.set(src, `${endpoint.replace(/\/$/, "")}/${bucket}/${key}`);
      } catch (e) {
        failed.push(`${src} (${String((e as Error).message ?? e)})`);
      }
      done++;
      if (done % 25 === 0) console.log(`  ${done}/${urls.size}`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  // point the database at the copies (one statement per column, inside one transaction)
  const olds = [...moved.keys()], news = [...moved.values()];
  await db.query("begin");
  try {
    for (const [t, c] of COLUMNS) {
      const r = await db.query(
        `update ${t} x set ${c} = m.new_url from unnest($1::text[], $2::text[]) as m(old_url, new_url) where x.${c} = m.old_url`, [olds, news]);
      if (r.rowCount) console.log(`${t}.${c}: ${r.rowCount} links updated`);
    }
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
  console.log(`\nCopied ${moved.size} of ${urls.size}.`);
  if (failed.length) console.log(`${failed.length} kept their old link (re-run to retry):\n  ${failed.slice(0, 20).join("\n  ")}`);
  await db.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
