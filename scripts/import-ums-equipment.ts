/**
 * Imports the catalogue of umsdental.com (United Medical Suppliers — the same company): name, brand,
 * description, photos, prices, stock, sizes. Clinic devices go to the six "Setup your clinic" sections,
 * everything else to the Dentists page (types and specialties: scripts/lib/ums-place.ts).
 * What UMS files under a university year also goes to that year on the Students page.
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
import { audienceOf, place, yearsOf, CLINIC, NEW_TYPES } from "./lib/ums-place";
import { fetchUms } from "./lib/ums-source";

config({ path: ".env.local" });
config();

const APPLY = process.argv.includes("--apply");
const UPDATE = process.argv.includes("--update");
const SKIP_NAME = /special offer\s*#?\d+\b(?!.*[a-z]{4})|^test$/i;
/** A name this close to one of ours is reported instead of copied. */
const SAME = 0.8;
/** A photo up to this size is served as it is, without the image optimiser (see ProductCard): the URL ends in #s. */
const SMALL_PHOTO = 60 * 1024;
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
/** Same, for the rest of the catalogue: UMS name → our product's English name. */
const SAME_NAME: Record<string, string> = {
  "Tor Vm Saddle Matrices Kit 36pcs": "TOR-VM Saddle Metal Matrices Kit 36pcs (Original)",
  "Tor Vm Polishing AND Finishing Strips 25pcs": "Finishing and Polishing Strips 25pcs (Original)",
  "Mixing Tips Blue For Temporary Crown 1pc": "Mixing Tip, Blue (for Temporary Crown Material)",
  "Plastic Syringe 3ml 1srn": "Plastic Syringe 3ml",
  "Lascod Silaxil Medium Regular body": "Lascod Silaxil Medium Body 140ml",
  "Lascod Zeffiro Excavator": "Zeffiro Excavator",
  "Alcohol 70% With Spray 1L": "Ethyl Alcohol Spray 70% (1L)",
  "Rotex Endo Ruler 1pc": "Rotex Endo Ruler",
  "Charm Dual Cure Core Build Up": "Charm Core | Dual-cured Core Build-up Composite 5 ml",
  "Acrostone Self Cure Special Tray": "Acrostone Special Tray Material (Chemical Cure)",
  "Alginate Zhermack Tropicalgin Normal Set": "Zhermack Tropicalgin (453g) - Normal Set",
  "Cicada Light Cure 1 Sec Curing": "CICADA 1 SEC Light Cure Device",
  "Charm Temporary Cement Charm Ne Syringe": "Charm NE Temporary Cement",
  "Jk Mta Root Canal Material": "MTA Root Canal Material - JK Dental Vision",
  "Woodpecker Obturation System FI-Gun And FI-Pen": "Woodpecker Obturation Gun pen",
  "MaxFill Flowable composite 1syringe": "MaxFill Flowable Composite",
  "BMS Kriovit Ice Spray 200 ml": "KRIOVIT Endo Ice Spray - BMS",
  "Flamingo Rubber Dam Box Heavy": "Flamingo Rubber Dam Box Heavy (1 Pack 36 Pcs)",
};
const OUR_NAME = new Map(Object.entries(SAME_NAME).map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]));
/** Close names that are different products (another model or shade). */
const DIFFERENT = new Set(["micromotor strong 210 with contra mk dent low speed", "micromotor strong 207 with contra strong low speed", "ivoclar composite tetric n ceram a3"]);
const SAME_AS_LOWER = new Map(Object.entries(SAME_AS).map(([k, v]) => [k.toLowerCase(), v]));
const NO_BRAND = new Set(["local-made", "china-made", "china made", "pakistani-made", "local", ""]);
const BRAND_NAMES: Record<string, string> = { woodpecker: "Woodpecker", "woodpecker dte": "Woodpecker DTE", xpedent: "Xpedent", jeep: "Jeep", coxo: "COXO" };

type Ums = {
  id: string; _deleted?: boolean; name?: string; slug?: string; sku?: string; description?: string; is_in_stock?: boolean;
  stock_quantity?: number | null; prices: { price?: string; regular_price?: string; sale_price?: string };
  images?: { src: string }[]; brands?: { name: string }[]; categories?: { slug: string }[];
  variations?: { name?: string; price?: string; stock?: string; attributes?: { name: string; value: string }[] }[]; attributes?: { name: string; has_variations?: boolean }[];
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
    .replace(/(<|&lt;)img\b[^<]*?data:image\/[^\s"”'<]*["”']?[^<]*/gi, "")   // whole photos pasted into the text as code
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

/** UMS keeps some options as link words: "a2" → "A2", "18l" → "18L", "black" → "Black". */
const optionLabel = (v: string) => (/^([a-d]\d(\.5)?|\d+l)$/.test(v) ? v.toUpperCase() : /^[a-z]/.test(v) ? v[0].toUpperCase() + v.slice(1) : v);

/** The photos that are already light enough to be served as they are. */
async function smallPhotos(urls: string[]) {
  const list = [...new Set(urls)], out = new Set<string>();
  let i = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (i < list.length) {
      const u = list[i++];
      try {
        const r = await fetch(u, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
        const n = Number(r.headers.get("content-length"));
        if (r.ok && n > 0 && n <= SMALL_PHOTO) out.add(u);
      } catch { /* unknown size: the optimiser handles it */ }
    }
  }));
  return out;
}

async function main() {
  const { live: all, deleted } = await fetchUms<Ums>();

  const report: string[] = [];
  const names = new Set<string>();
  const picked = all.flatMap((p) => {
    const name = p.name ? cleanName(p.name) : "";
    if (!name || SKIP_NAME.test(name)) return [];
    const at = place(name, (p.categories ?? []).map((c) => c.slug));
    if (!at) { report.push(`- LEFT OUT (no category on UMS and unclear from its name): ${name}`); return []; }
    if (!(money(p.prices?.regular_price || p.prices?.price) ?? 0)) { report.push(`- LEFT OUT (no price on UMS): ${name}`); return []; }
    if (names.has(name.toLowerCase()) && !at.clinic) { report.push(`- LEFT OUT (listed twice on UMS): ${name}`); return []; }
    names.add(name.toLowerCase());
    return [{ p, name, at }];
  });
  const small = await smallPhotos(picked.flatMap(({ p }) => (p.images ?? []).map((i) => i.src)));
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await db.connect();

  const sectionIds = new Map((await db.query<{ id: string; slug: string }>(
    `select id, slug from categories where slug = any($1)`, [[...new Set([...Object.values(CLINIC), ...picked.flatMap((x) => x.at.categories), ...NEW_TYPES.flatMap((t) => t.parent ?? [])])]])).rows.map((r) => [r.slug, r.id]));
  for (const [i, t] of NEW_TYPES.entries()) {
    if (sectionIds.has(t.slug)) continue;
    report.push(`- NEW TYPE ${t.name}${t.parent ? ` (under ${t.parent})` : ""}`);
    if (APPLY) sectionIds.set(t.slug, (await db.query<{ id: string }>(
      `insert into categories (slug, name_en, parent_id, sort_order, show_for_dentists) values ($1, $2, $3, $4, true) returning id`,
      [t.slug, t.name, t.parent ? sectionIds.get(t.parent) : null, 100 + i])).rows[0].id);
  }
  const specialtyIds = new Map((await db.query<{ id: string; slug: string }>(`select id, slug from specialties`)).rows.map((r) => [r.slug, r.id]));
  const brands = new Map((await db.query<{ id: string; slug: string }>(`select id, slug from brands`)).rows.map((r) => [r.slug, r.id]));
  const existing = (await db.query<{ id: string; slug: string; legacy_handle: string | null; is_published: boolean; name_en: string | null }>(`select id, slug, legacy_handle, is_published, name_en from products`)).rows;
  const yearIds = new Map((await db.query<{ id: string; number: number }>(`select id, number from academic_years`)).rows.map((y) => [y.number, y.id]));
  const bySlug = new Map(existing.map((p) => [p.slug, p]));
  const byName = new Map(existing.filter((p) => p.name_en && !p.legacy_handle?.startsWith("ums-")).map((p) => [p.name_en!.toLowerCase(), p]));
  /** One we already sell: our name, price and photos stay; it only joins the UMS types, and students-only becomes both. */
  const join = async (id: string, categories: string[], specialties: string[], years: string[]) => {
    if (!APPLY) return;
    await db.query(`insert into product_categories (product_id, category_id) select $1, unnest($2::uuid[]) on conflict do nothing`, [id, categories]);
    await db.query(`insert into product_specialties (product_id, specialty_id) select $1, unnest($2::uuid[]) on conflict do nothing`, [id, specialties]);
    await db.query(`update products set audience = 'both' where id = $1 and (audience = 'student' or ($2 and audience <> 'both'))`, [id, years.length > 0]);
    // the years chosen in our dashboard win
    await db.query(`insert into product_years (product_id, year_id) select $1, unnest($2::uuid[]) where not exists (select 1 from product_years where product_id = $1)`, [id, years]);
  };
  const twinsDone = new Set<string>();
  const byHandle = new Map(existing.map((p) => [p.legacy_handle, p.id]));
  const takenSlugs = new Set(existing.map((p) => p.slug));

  // our closest product to every UMS name, in one query
  const twins = new Map((await db.query<{ name: string; id: string; name_en: string; slug: string; sim: number }>(
    `select n.name, t.* from unnest($1::text[]) n(name) cross join lateral (
       select id, name_en, slug, similarity(lower(name_en), lower(n.name)) sim from products
        where coalesce(legacy_handle, '') not like 'ums-%' and similarity(lower(name_en), lower(n.name)) > 0.5
        order by sim desc limit 1) t`, [picked.map((x) => x.name)])).rows.map((t) => [t.name, t]));
  const handles = new Set<string>();
  const known: { id: string; audience: string; years: string[] }[] = [];
  const noPhoto = new Set((await db.query<{ id: string }>(
    `select id from products p where legacy_handle like 'ums-%' and not is_published and not exists (select 1 from product_images i where i.product_id = p.id)`)).rows.map((x) => x.id));
  const fresh: Record<string, unknown>[] = [];
  let created = 0, updated = 0, skipped = 0, dupes = 0, hidden = 0;
  for (const { p, name, at } of picked) {
    let handle = p.slug ? `ums-${p.slug}` : `ums-id-${p.id}`;   // some UMS products have no link of their own
    if (handles.has(handle) || byHandle.has(`ums-id-${p.id}`)) handle = `ums-id-${p.id}`;
    handles.add(handle);
    const sections = at.categories;
    let existingId = byHandle.get(handle);
    const sectionIdList = sections.map((s) => sectionIds.get(s)).filter(Boolean) as string[];

    // one we already sell: a published one only joins the section; an unpublished one is filled from UMS
    const ours = bySlug.get(SAME_AS_LOWER.get(name.toLowerCase()) ?? "") ?? byName.get(OUR_NAME.get(name.toLowerCase()) ?? "");
    const slugs = (p.categories ?? []).map((c) => c.slug);
    const yearList = yearsOf(slugs).map((n) => yearIds.get(n)).filter(Boolean) as string[];
    const audience = audienceOf(slugs);
    const specialtyList = at.specialties.map((x) => specialtyIds.get(x)).filter(Boolean) as string[];
    if (ours && !twinsDone.has(ours.slug)) {
      twinsDone.add(ours.slug);
      if (ours.is_published) {
        dupes++;
        report.push(`- ALREADY OURS, added to [${sections.join(", ")}]: ${name} → /products/${ours.slug} (our price and photos kept)`);
        await join(ours.id, sectionIdList, specialtyList, yearList);
        continue;
      }
      existingId = ours.id;
    } else if (ours) { skipped++; continue; }
    if (existingId && !ours && yearList.length) known.push({ id: existingId, audience, years: yearList });
    const nowHasPhoto = existingId && noPhoto.has(existingId) && (p.images ?? []).some((i) => /^https:/.test(i.src) && !i.src.includes("placehold.co"));
    if (existingId && !UPDATE && !ours && !nowHasPhoto) { skipped++; continue; }

    // anything else that looks like a product we already have is reported, not copied
    if (!existingId && !DIFFERENT.has(name.toLowerCase())) {
      const twin = twins.get(name);
      if (twin && twin.sim <= SAME) report.push(`- CHECK ${name} ~ ${twin.name_en} (${(twin.sim * 100).toFixed(0)}%)`);
      if (twin && twin.sim > SAME) { dupes++; await join(twin.id, sectionIdList, specialtyList, yearList); report.push(`- ALREADY OURS **${name}** ≈ ${twin.name_en} (/products/${twin.slug}, ${(twin.sim * 100).toFixed(0)}%)`); continue; }
    }

    const regular = money(p.prices.regular_price || p.prices.price) ?? 0;
    const sale = money(p.prices.sale_price);
    const onSale = sale != null && sale > 0 && sale < regular;
    // options UMS never priced one by one cost what the product costs, and their stock isn't counted
    const variants = (p.variations ?? []).map((v) => ({
      name: (v.name ?? v.attributes?.map((x) => optionLabel(decode(x.value))).filter(Boolean).join(" / ") ?? "").trim(),
      price: Number(v.price) > 0 ? Number(v.price) : v.name ? 0 : (onSale ? sale : regular), stock: v.stock,
    })).filter((v, i, list) => v.name && v.price > 0 && list.findIndex((x) => x.name === v.name) === i);
    const cheapest = variants.length ? Math.min(...variants.map((v) => Number(v.price))) : null;
    // UMS says "in stock" but counts 0 of every option: the count isn't kept there
    const counted = variants.some((v) => Number(v.stock) > 0) || !p.is_in_stock;
    const isShades = variants.length > 0 && variants.every((v) => /^[A-D]\d(\.5)?[A-Z]?$/i.test(v.name.trim()));
    const optionName = isShades ? "Shade" : ({ Shades: "Shade", pieces: "Pieces", Litters: "Litres", Forms: "Form" } as Record<string, string>)[p.attributes?.find((a) => a.has_variations)?.name ?? ""] ?? p.attributes?.find((a) => a.has_variations)?.name ?? "Size";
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
    const images = (p.images ?? []).map((i) => i.src).filter((u) => /^https:\/\//.test(u) && !u.includes("placehold.co")).map((u) => (small.has(u) ? `${u}#s` : u));
    if (!images.length && !existingId) hidden++;
    const cols = {
      legacy_handle: ours ? null : handle, sku: p.sku ? `UMS-${p.sku}` : null, name_en: name,
      description_en: cleanDescription(p.description), brand_id: brandId,
      primary_category_id: sectionIds.get(sections[0]) ?? null, product_type: at.clinic ? "equipment" : null,
      price: cheapest ?? (onSale ? sale : regular), compare_at_price: cheapest == null && onSale ? regular : null,
      track_inventory: !p.is_in_stock || qty != null, stock_qty: p.is_in_stock ? (qty ?? 0) : 0,
      audience, is_published: images.length > 0,
      option_names: JSON.stringify(variants.length ? [optionName] : []),
      source_collections: ["umsdental"],
    };
    report.push(`- ${ours ? "FILLED + PUBLISHED (ours, was hidden)" : existingId ? "UPDATE" : "NEW"} [${sections.join(", ")}] ${name} — ${cols.price} EGP${onSale ? ` (was ${regular})` : ""}, ${images.length ? `${images.length} photos` : "NO PHOTO, hidden"}${variants.length ? `, sizes: ${variants.map((v) => v.name).join("/")}` : ""}${p.is_in_stock ? "" : ", OUT OF STOCK"}`);
    if (!APPLY) { existingId ? updated++ : created++; continue; }

    if (!existingId) {
      let slug = slugify(name) || handle;
      for (let i = 2; takenSlugs.has(slug); i++) slug = `${slugify(name)}-${i}`;
      takenSlugs.add(slug);
      fresh.push({ ...cols, slug, option_names: variants.length ? [optionName] : [], images, categories: sectionIdList, specialties: specialtyList, years: yearList,
        variants: variants.map((v) => ({ options: { [optionName]: v.name }, price: Number(v.price), stock_qty: counted ? Math.max(0, Number(v.stock) || 0) : null })) });
      continue;
    }

    await db.query("begin");
    try {
      const id = existingId;
      const keys = Object.keys(cols) as (keyof typeof cols)[];
      {
        const upd = ours ? keys.filter((k) => k !== "legacy_handle") : keys;
        await db.query(`update products set ${upd.map((k, i) => `${k} = $${i + 2}`).join(", ")} where id = $1`, [id, ...upd.map((k) => cols[k])]);
        // ours: keep its own categories and sizes; only the photos are replaced (when UMS has some)
        const clear = ours ? (images.length ? ["product_images"] : []) : ["product_images", "product_variants", "product_categories", "product_specialties"];
        for (const t of clear) await db.query(`delete from ${t} where product_id = $1`, [id]);
      }
      for (const [i, url] of images.entries())
        await db.query(`insert into product_images (product_id, url, sort_order) values ($1, $2, $3)`, [id, url, i]);
      const hasSizes = ours ? Boolean((await db.query(`select 1 from product_variants where product_id = $1 limit 1`, [id])).rowCount) : false;
      if (!hasSizes) for (const [i, v] of variants.entries())
        await db.query(`insert into product_variants (product_id, options, price, stock_qty, sort_order) values ($1, $2, $3, $4, $5)`,
          [id, JSON.stringify({ [optionName]: v.name }), Number(v.price), counted ? Math.max(0, Number(v.stock) || 0) : null, i]);
      await db.query(`insert into product_categories (product_id, category_id) select $1, unnest($2::uuid[]) on conflict do nothing`,
        [id, sections.map((s) => sectionIds.get(s)).filter(Boolean)]);
      if (at.specialties.length) await db.query(`insert into product_specialties (product_id, specialty_id) select $1, unnest($2::uuid[]) on conflict do nothing`,
        [id, specialtyList]);
      await db.query(`insert into product_years (product_id, year_id) select $1, unnest($2::uuid[]) on conflict do nothing`, [id, yearList]);
      await db.query("commit");
      updated++;
    } catch (e) {
      await db.query("rollback");
      report.push(`  ! FAILED ${name}: ${String(e)}`);
    }
  }

  // imported before the university years were read: put them on the Students page too
  const yearless = new Set((await db.query<{ id: string }>(
    `select id from products p where id = any($1::uuid[]) and not exists (select 1 from product_years y where y.product_id = p.id)`, [known.map((k) => k.id)])).rows.map((x) => x.id));
  const add = known.filter((k) => yearless.has(k.id));
  report.push(`- ADDED TO THE STUDENTS PAGE: ${add.length} imported earlier`);
  if (APPLY && add.length) {
    await db.query(`with x as (select * from jsonb_to_recordset($1::jsonb) as x(id uuid, audience text, years uuid[])),
        a as (update products p set audience = x.audience::audience from x where p.id = x.id and p.audience = 'dentist')
      insert into product_years (product_id, year_id) select x.id, unnest(x.years) from x on conflict do nothing`, [JSON.stringify(add)]);
  }
  // UMS took these off its site: hidden here, not deleted
  const gone = deleted.map((p) => byHandle.get(`ums-id-${p.id}`) ?? (p.slug && !handles.has(`ums-${p.slug}`) ? byHandle.get(`ums-${p.slug}`) : undefined)).filter(Boolean) as string[];
  const goneNow = existing.filter((p) => gone.includes(p.id) && p.is_published);
  for (const p of goneNow) report.push(`- HIDDEN (UMS removed it from its site): ${p.name_en}`);
  if (APPLY && goneNow.length) await db.query(`update products set is_published = false where id = any($1::uuid[])`, [goneNow.map((p) => p.id)]);

  // descriptions imported earlier with a photo pasted in as code
  const pasted = (await db.query<{ id: string; description_en: string; name_en: string }>(`select id, name_en, description_en from products where legacy_handle like 'ums-%' and description_en like '%data:image%'`)).rows;
  for (const p of pasted) {
    report.push(`- CLEANED the description of ${p.name_en}`);
    if (APPLY) await db.query(`update products set description_en = $2 where id = $1`, [p.id, cleanDescription(p.description_en)]);
  }
  // new products, 100 at a time: each group is one transaction, so it is there whole or not at all
  for (let at = 0; at < fresh.length; at += 100) {
    const group = JSON.stringify(fresh.slice(at, at + 100));
    await db.query("begin");
    try {
      await db.query(`create temp table src on commit drop as
        select x, gen_random_uuid() as id from jsonb_array_elements($1::jsonb) x`, [group]);
      await db.query(`insert into products (id, slug, legacy_handle, sku, name_en, description_en, brand_id, primary_category_id, product_type, price, compare_at_price,
          track_inventory, stock_qty, audience, is_published, option_names, source_collections)
        select id, x->>'slug', x->>'legacy_handle', x->>'sku', x->>'name_en', x->>'description_en', (x->>'brand_id')::uuid, (x->>'primary_category_id')::uuid, x->>'product_type',
          (x->>'price')::numeric, (x->>'compare_at_price')::numeric, (x->>'track_inventory')::boolean, (x->>'stock_qty')::int, (x->>'audience')::audience, (x->>'is_published')::boolean,
          x->'option_names', array(select jsonb_array_elements_text(x->'source_collections')) from src`);
      await db.query(`insert into product_images (product_id, url, sort_order) select id, u.url, u.n - 1 from src, jsonb_array_elements_text(x->'images') with ordinality u(url, n)`);
      await db.query(`insert into product_variants (product_id, options, price, stock_qty, sort_order)
        select id, v.v->'options', (v.v->>'price')::numeric, (v.v->>'stock_qty')::int, v.n - 1 from src, jsonb_array_elements(x->'variants') with ordinality v(v, n)`);
      await db.query(`insert into product_categories (product_id, category_id) select id, c::uuid from src, jsonb_array_elements_text(x->'categories') c on conflict do nothing`);
      await db.query(`insert into product_specialties (product_id, specialty_id) select id, c::uuid from src, jsonb_array_elements_text(x->'specialties') c on conflict do nothing`);
      await db.query(`insert into product_years (product_id, year_id) select id, y::uuid from src, jsonb_array_elements_text(x->'years') y on conflict do nothing`);
      await db.query("commit");
      created += Math.min(100, fresh.length - at);
    } catch (e) {
      await db.query("rollback");
      report.push(`  ! FAILED group ${at}-${at + 99}: ${String(e)}`); console.error(String(e));
    }
  }
  await db.end();

  mkdirSync("reports", { recursive: true });
  const head = `# UMS import (${APPLY ? "applied" : "dry run"})\n\n${created} new, ${updated} updated, ${skipped} already imported, ${dupes} skipped as likely duplicates, ${hidden} hidden until they get a photo.\n\n`;
  writeFileSync("reports/ums-import.md", head + report.join("\n") + "\n");
  console.log(head.trim(), "\nReport: reports/ums-import.md");
}

main().catch((e) => { console.error(e); process.exit(1); });
