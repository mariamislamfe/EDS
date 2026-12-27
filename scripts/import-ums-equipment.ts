/**
 * Imports the clinic equipment from umsdental.com (United Medical Suppliers — the same company)
 * into the six "Setup your clinic" sections: name, brand, description, photos, prices, stock, sizes.
 *
 *   npm run import:ums                 # dry run: what would be created, and likely duplicates
 *   npm run import:ums -- --apply      # create the products
 *
 * Safe to re-run: products are keyed by legacy_handle "ums-<slug>"; ones already imported are skipped
 * (add --update to refresh their prices, stock, photos and description).
 * Products that look like one we already sell are only reported, never touched — see the report.
 */
import { config } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";
import sanitizeHtml from "sanitize-html";

config({ path: ".env.local" });
config();

const APPLY = process.argv.includes("--apply");
const UPDATE = process.argv.includes("--update");
const SOURCE = "https://www.umsdental.com/api/products";

/** UMS category slug → our clinic section slug */
const SECTIONS: Record<string, string> = {
  "dental-units": "dental-units",
  "autoclaves-and-water-distiller": "autoclaves",
  "x-ray-units": "x-ray-machines",
  "x-ray-sensors-and-holders": "x-ray-machines",
  loupe: "loupes",
  "ultrasonic-scalers-and-polisher": "ultrasonic",
  "endo-motor-and-apex": "apex-rotary",
};
const SKIP_NAME = /\btips?\b|spare|powder|^special offer\s*#?\d+$/i;
/** UMS products we already sell (checked by hand from the dry-run report): UMS name → our product slug.
 *  A published one of ours keeps its own data and only joins the clinic section; an unpublished one
 *  gets the UMS photos, description and price and is published. */
const SAME_AS: Record<string, string> = {
  "Woodpecker U6 LED Ultrasonic Scaler": "woodpecker-ultrasonic-scaler-u6-led",
  "Woodpecker Apex Locator woodpex Gold Plus V": "woodpecker-woodpex-v-apex-locator",
  "Woodpecker Apex Locator Woodpex III Pro Gold Plus": "woodpecker-apex-gold-plus-iii",
  "Woodpecker Apex Locator WoodPex lll Blue": "woodpecker-apex-locator-woodpex-lll-blue",
  "Woodpecker I Sensor Size2": "woodpecker-rvg-i-sensor",
  "Drs Finder Apex Locator": "dr-finder-apex-locator-sinirgia",
  "Drs Finder Ultra Apex Locator": "dr-finder-ultra-apex-locator-sinirgia",
  "Mopex pro Endo Motor": "mopex-pro-endomotor-sinirgia",
  "Bomdent Apex Locator": "bomedent-apex-locator",
  "Eighteeth Epex pro Apex Locator": "epex-pro",
  "Woodpecker Ai Motor Black Edition By Dr. Yoshi Terauchi": "woodpecker-model-ai-endo-motor-dr-yoshi-edition",
  "Drs Finder Ultra + Mopex Pro": "bundle-dr-finder-mopex-pro-sinirgia",
};
const SAME_AS_LOWER = new Map(Object.entries(SAME_AS).map(([k, v]) => [k.toLowerCase(), v]));
const NO_BRAND = new Set(["local-made", "china-made", "china made", "pakistani-made", "local", ""]);
const BRAND_NAMES: Record<string, string> = { woodpecker: "Woodpecker", "woodpecker dte": "Woodpecker DTE", xpedent: "Xpedent", jeep: "Jeep", coxo: "COXO" };

type Ums = {
  id: string; name?: string; slug?: string; sku?: string; description?: string; is_in_stock: boolean;
  stock_quantity?: number | null; prices: { price?: string; regular_price?: string; sale_price?: string };
  images?: { src: string }[]; brands?: { name: string }[]; categories?: { slug: string }[];
  variations?: { name: string; price: string; stock: string }[];
};

const decode = (s: string) => s
  .replace(/&#0?38;|&amp;/g, "&").replace(/&#8211;/g, "–").replace(/&#8217;/g, "’").replace(/&nbsp;/g, " ")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const cleanName = (s: string) => decode(s).replace(/\bUnite\b/g, "Unit").replace(/\s*\.\s*$/, "").replace(/\s+/g, " ").trim();
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, " ").trim().replace(/[\s_-]+/g, "-").slice(0, 80);
const money = (v?: string) => (v ? Math.round(Number(v)) / 100 : null);

function cleanDescription(html?: string) {
  if (!html) return null;
  const fixed = html
    .replace(/(\d)\s*\uFFFD\s*C\b/g, "$1 °C")        // "134�C" → "134 °C"
    .replace(/\uFFFD/g, " ")
    .replace(/(\S)\u2014(\S)/g, "$1 $2")              // "3—times" (a lost space in the source) → "3 times"
    .replace(/<p[^>]*>\s*Product Info\s*<\/p>/i, "");
  const out = sanitizeHtml(fixed, {
    allowedTags: ["p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "h2", "h3", "h4", "table", "tbody", "tr", "td", "th"],
    allowedAttributes: {},
    exclusiveFilter: (f) => ["p", "li", "strong", "b"].includes(f.tag) && !f.text.replace(/\u00a0/g, " ").trim(),
  }).replace(/\u00a0/g, " ").trim();
  return out.replace(/<[^>]+>/g, "").trim().length > 10 ? out : null;
}

async function main() {
  const res = await fetch(SOURCE, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`UMS ${res.status}`);
  const all = Object.values(((await res.json()) as { overrides: Record<string, Ums> }).overrides);

  const picked = all.filter((p) => p.name && !SKIP_NAME.test(cleanName(p.name)) && (p.categories ?? []).some((c) => SECTIONS[c.slug]));
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await db.connect();

  const sectionIds = new Map((await db.query<{ id: string; slug: string }>(
    `select id, slug from categories where slug = any($1)`, [[...new Set(Object.values(SECTIONS))]])).rows.map((r) => [r.slug, r.id]));
  const brands = new Map((await db.query<{ id: string; slug: string }>(`select id, slug from brands`)).rows.map((r) => [r.slug, r.id]));
  const existing = (await db.query<{ id: string; slug: string; legacy_handle: string | null; is_published: boolean }>(`select id, slug, legacy_handle, is_published from products`)).rows;
  const bySlug = new Map(existing.map((p) => [p.slug, p]));
  const twinsDone = new Set<string>();
  const byHandle = new Map(existing.map((p) => [p.legacy_handle, p.id]));
  const takenSlugs = new Set(existing.map((p) => p.slug));

  const report: string[] = [];
  let created = 0, updated = 0, skipped = 0, dupes = 0;
  for (const p of picked) {
    const name = cleanName(p.name!);
    const handle = `ums-${p.slug}`;
    const sections = [...new Set((p.categories ?? []).map((c) => SECTIONS[c.slug]).filter(Boolean))];
    let existingId = byHandle.get(handle);
    const sectionIdList = sections.map((s) => sectionIds.get(s)).filter(Boolean) as string[];

    // one we already sell: a published one only joins the section; an unpublished one is filled from UMS
    const ours = bySlug.get(SAME_AS_LOWER.get(name.toLowerCase()) ?? "");
    if (ours && !twinsDone.has(ours.slug)) {
      twinsDone.add(ours.slug);
      if (ours.is_published) {
        dupes++;
        report.push(`- ALREADY OURS, added to [${sections.join(", ")}]: ${name} → /products/${ours.slug} (our price and photos kept)`);
        if (APPLY) await db.query(`insert into product_categories (product_id, category_id) select $1, unnest($2::uuid[]) on conflict do nothing`, [ours.id, sectionIdList]);
        continue;
      }
      existingId = ours.id;
    } else if (ours) { skipped++; continue; }
    if (existingId && !UPDATE && !ours) { skipped++; continue; }

    // anything else that looks like a product we already have is reported, not copied
    if (!existingId) {
      const { rows: [twin] } = await db.query<{ name_en: string; slug: string; sim: number }>(
        `select name_en, slug, similarity(lower(name_en), lower($1)) sim from products
          where coalesce(legacy_handle, '') not like 'ums-%' and legacy_handle is distinct from $2 and similarity(lower(name_en), lower($1)) > 0.8
          order by sim desc limit 1`, [name, handle]);
      if (twin) { dupes++; report.push(`- SKIPPED (we already have it?) **${name}** ≈ ${twin.name_en} (/products/${twin.slug}, ${(twin.sim * 100).toFixed(0)}%)`); continue; }
    }

    const regular = money(p.prices.regular_price || p.prices.price) ?? 0;
    const sale = money(p.prices.sale_price);
    const onSale = sale != null && sale > 0 && sale < regular;
    const variants = (p.variations ?? []).filter((v) => v.name && Number(v.price) > 0);
    const qty = typeof p.stock_quantity === "number" ? p.stock_quantity : null;
    const brandRaw = (p.brands?.[0]?.name ?? "").trim();
    let brandId: string | null = null;
    if (!NO_BRAND.has(brandRaw.toLowerCase())) {
      const bName = BRAND_NAMES[brandRaw.toLowerCase()] ?? brandRaw;
      const bSlug = slugify(bName);
      brandId = brands.get(bSlug) ?? null;
      if (!brandId && APPLY) {
        brandId = (await db.query<{ id: string }>(`insert into brands (slug, name) values ($1, $2) returning id`, [bSlug, bName])).rows[0].id;
        brands.set(bSlug, brandId);
      }
    }
    const cols = {
      legacy_handle: ours ? null : handle, sku: p.sku ? `UMS-${p.sku}` : null, name_en: name,
      description_en: cleanDescription(p.description), brand_id: brandId,
      primary_category_id: sectionIds.get(sections[0]) ?? null, product_type: "equipment",
      price: onSale ? sale : regular, compare_at_price: onSale ? regular : null,
      track_inventory: !p.is_in_stock || qty != null, stock_qty: p.is_in_stock ? (qty ?? 0) : 0,
      audience: "dentist", is_published: true,
      option_names: JSON.stringify(variants.length ? ["Size"] : []),
      source_collections: ["umsdental"],
    };
    const images = (p.images ?? []).map((i) => i.src).filter((u) => /^https:\/\//.test(u));
    report.push(`- ${ours ? "FILLED + PUBLISHED (ours, was hidden)" : existingId ? "UPDATE" : "NEW"} [${sections.join(", ")}] ${name} — ${cols.price} EGP${onSale ? ` (was ${regular})` : ""}, ${images.length} photos${variants.length ? `, sizes: ${variants.map((v) => v.name).join("/")}` : ""}${p.is_in_stock ? "" : ", OUT OF STOCK"}`);
    if (!APPLY) { existingId ? updated++ : created++; continue; }

    await db.query("begin");
    try {
      let id = existingId;
      const keys = Object.keys(cols) as (keyof typeof cols)[];
      if (id) {
        const upd = ours ? keys.filter((k) => k !== "legacy_handle") : keys;
        await db.query(`update products set ${upd.map((k, i) => `${k} = $${i + 2}`).join(", ")} where id = $1`, [id, ...upd.map((k) => cols[k])]);
        // ours: keep its own categories and sizes; only the photos are replaced (when UMS has some)
        const clear = ours ? (images.length ? ["product_images"] : []) : ["product_images", "product_variants", "product_categories"];
        for (const t of clear) await db.query(`delete from ${t} where product_id = $1`, [id]);
      } else {
        let slug = slugify(name) || handle;
        for (let i = 2; takenSlugs.has(slug); i++) slug = `${slugify(name)}-${i}`;
        takenSlugs.add(slug);
        const all2 = { ...cols, slug } as Record<string, unknown>;
        const k2 = Object.keys(all2);
        id = (await db.query<{ id: string }>(`insert into products (${k2.join(", ")}) values (${k2.map((_, i) => `$${i + 1}`).join(", ")}) returning id`, k2.map((k) => all2[k]))).rows[0].id;
      }
      for (const [i, url] of images.entries())
        await db.query(`insert into product_images (product_id, url, sort_order) values ($1, $2, $3)`, [id, url, i]);
      const hasSizes = ours ? Boolean((await db.query(`select 1 from product_variants where product_id = $1 limit 1`, [id])).rowCount) : false;
      if (!hasSizes) for (const [i, v] of variants.entries())
        await db.query(`insert into product_variants (product_id, options, price, stock_qty, sort_order) values ($1, $2, $3, $4, $5)`,
          [id, JSON.stringify({ Size: v.name }), Number(v.price), Math.max(0, Number(v.stock) || 0), i]);
      await db.query(`insert into product_categories (product_id, category_id) select $1, unnest($2::uuid[]) on conflict do nothing`,
        [id, sections.map((s) => sectionIds.get(s)).filter(Boolean)]);
      await db.query("commit");
      existingId ? updated++ : created++;
    } catch (e) {
      await db.query("rollback");
      report.push(`  ! FAILED ${name}: ${String(e)}`);
    }
  }
  await db.end();

  mkdirSync("reports", { recursive: true });
  const head = `# UMS equipment import (${APPLY ? "applied" : "dry run"})\n\n${created} new, ${updated} updated, ${skipped} already imported, ${dupes} skipped as likely duplicates.\n\n`;
  writeFileSync("reports/ums-import.md", head + report.join("\n") + "\n");
  console.log(head.trim(), "\nReport: reports/ums-import.md");
}

main().catch((e) => { console.error(e); process.exit(1); });
