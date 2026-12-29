import { LIST_INDEX_SQL } from "./list-index";
import type { IndexProduct } from "./list-match";
import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { one, q } from "@/lib/db";
import type { DepositSettings, FirstOrderOffer } from "@/lib/types";
import type {
  AcademicYear, Banner, Brand, BrowseFilters, BrowseResult, BundleItem, CatalogBundle, CatalogProduct,
  Category, PaymentMethod, ProductDetail, StoreSettings, Taxon,
} from "@/lib/types";

/**
 * Public catalog reads (published content only). Every function is cached with
 * the "catalog" tag, re-validated whenever an admin saves anything
 * (lib/admin/actions.ts → refreshStorefront) and whenever an order changes the
 * stock. Otherwise the database is left asleep: the time-based fallback is a day.
 * Campaigns and banners that start or end on a date switch on time (see phase).
 */
const TAG = "catalog";
const REVALIDATE = 86_400;
// a new deployment starts from fresh data
const VERSION = process.env.VERCEL_GIT_COMMIT_SHA ?? "local";

function cached<A extends unknown[], R>(key: string, fn: (...args: A) => Promise<R>, revalidate = REVALIDATE) {
  const read = unstable_cache((_phase: number, ...args: A) => fn(...args), [key, VERSION], { tags: [TAG], revalidate });
  return async (...args: A) => read(await phase(), ...args);
}

/** The dates on which a campaign or a banner starts or ends. */
const getSwitchDates = unstable_cache(async () => (await q<{ t: number }>(
  `select distinct extract(epoch from t)::float8 * 1000 as t from (
     select unnest(array[starts_at, ends_at]) as t from campaigns where is_active
     union all select unnest(array[starts_at, ends_at]) from banners where is_active) x where t is not null`)).map((r) => r.t),
  ["switch-dates", VERSION], { tags: [TAG], revalidate: REVALIDATE });
/** How many of those dates have passed: part of every cache key, so prices change on time without polling. */
const phase = cache(async () => {
  const now = Date.now(), dates = await getSwitchDates();
  const next = Math.min(...dates.filter((t) => t > now));
  // a page built ahead of time is rebuilt when the next of these dates arrives
  if (next - now < REVALIDATE * 1000) await unstable_cache(async () => next, ["switch-at", VERSION, String(next)], { tags: [TAG], revalidate: Math.max(1, Math.ceil((next - now) / 1000)) })();
  return dates.filter((t) => t <= now).length;
});

const LIST_COLUMNS =
  "id, slug, sku, name_en, name_ar, short_description_en, short_description_ar, brand_id, brand_name, brand_slug, primary_category_id, product_type, audience, is_published, is_featured, is_best_seller, is_new_arrival, sales_count, created_at, option_names, base_price, price, compare_at_price, image_url, image_url_2, in_stock, has_variants";

// ---------------- browse ----------------
export const browseProducts = cached("browse", async (filters: BrowseFilters): Promise<BrowseResult> => {
  const row = await one<{ r: BrowseResult }>(`select public.browse_products($1::jsonb) as r`, [JSON.stringify(filters)]);
  return row!.r;
});

export const searchSuggestions = cached("suggest", async (term: string): Promise<CatalogProduct[]> => {
  if (term.trim().length < 2) return [];
  return q<CatalogProduct>(`select ${LIST_COLUMNS} from public.search_products($1, 8)`, [term]);
});

export const getProductsByIds = cached("by-ids", async (ids: string[]): Promise<CatalogProduct[]> => {
  if (!ids.length) return [];
  const rows = await q<CatalogProduct>(`select ${LIST_COLUMNS} from catalog_products where is_published and id = any($1::uuid[])`, [ids.slice(0, 60)]);
  return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as CatalogProduct[];
});

/** Every published product with its options, for matching customers' lists. */
// (the whole catalogue, so it is re-read at most daily; a save in the dashboard refreshes it at once)
export const getListIndex = cached("list-index", () => q<IndexProduct>(LIST_INDEX_SQL));

// ---------------- product detail ----------------
export const getProduct = cache(
  cached("product", async (slug: string): Promise<ProductDetail | null> => {
    const base = await one<CatalogProduct>(`select ${LIST_COLUMNS} from catalog_products where slug = $1 and is_published`, [slug]);
    if (!base) return null;
    const [full, images, variants, categories, years, specialties] = await Promise.all([
      one<Pick<ProductDetail, "description_en" | "description_ar" | "specifications" | "track_inventory" | "stock_qty" | "low_stock_threshold" | "allow_backorder">>(
        `select description_en, description_ar, specifications, track_inventory, stock_qty, low_stock_threshold, allow_backorder from products where id = $1`, [base.id]),
      q<{ url: string; alt: string | null }>(`select url, alt from product_images where product_id = $1 order by sort_order`, [base.id]),
      q<ProductDetail["variants"][number]>(
        `select id, sku, options, price, compare_at_price, stock_qty, image_url, is_active, sort_order
           from catalog_variants where product_id = $1 and is_active order by sort_order`, [base.id]),
      q<Taxon>(`select c.id, c.slug, c.name_en, c.name_ar from product_categories pc join categories c on c.id = pc.category_id
                 where pc.product_id = $1 and c.is_visible order by (c.id = $2) desc, c.sort_order`, [base.id, base.primary_category_id]),
      q<Taxon>(`select y.id, y.slug, y.name_en, y.name_ar from product_years py join academic_years y on y.id = py.year_id
                 where py.product_id = $1 and y.is_enabled order by y.number`, [base.id]),
      q<Taxon>(`select s.id, s.slug, s.name_en, s.name_ar from product_specialties ps join specialties s on s.id = ps.specialty_id
                 where ps.product_id = $1 and s.is_visible order by s.sort_order`, [base.id]),
    ]);
    return { ...base, ...full!, images, variants, categories, years, specialties };
  }),
);

export const getRelatedProducts = cached("related", async (productId: string, categoryIds: string[]): Promise<CatalogProduct[]> => {
  return q<CatalogProduct>(
    `with manual as (
       select related_id as id, sort_order as rank from related_products where product_id = $1
     ), same_cat as (
       select distinct pc.product_id as id, 1000 as rank from product_categories pc
       where pc.category_id = any($2::uuid[]) and pc.product_id <> $1
     ), picked as (
       select id, min(rank) as rank from (select * from manual union all select * from same_cat) x group by id
     )
     select ${LIST_COLUMNS.split(", ").map((c) => `c.${c}`).join(", ")}
       from picked p join catalog_products c on c.id = p.id
      where c.is_published
      order by p.rank, c.in_stock desc, c.sales_count desc
      limit 12`,
    [productId, categoryIds],
  );
});

/** Products linked in the dashboard (“Related products”), in both directions: items that are used together. */
export const getPairedProducts = cached("paired", async (productId: string): Promise<CatalogProduct[]> =>
  q<CatalogProduct>(
    `with pairs as (
       select related_id as id, sort_order from related_products where product_id = $1
       union
       select product_id as id, 1000 + sort_order from related_products where related_id = $1
     )
     select ${LIST_COLUMNS.split(", ").map((c) => `c.${c}`).join(", ")}
       from (select id, min(sort_order) as rank from pairs group by id) p join catalog_products c on c.id = p.id
      where c.is_published order by p.rank limit 12`, [productId]));

// ---------------- taxonomy ----------------
export const getYears = cached("years", async (): Promise<AcademicYear[]> =>
  q<AcademicYear>(`select * from academic_years where is_enabled order by sort_order, number`));

export const getYear = cache(async (slug: string) => (await getYears()).find((y) => y.slug === slug) ?? null);

export const getCategories = cached("categories", async (): Promise<Category[]> =>
  q<Category>(`select * from categories where is_visible order by sort_order, name_en`));

export const getSpecialties = cached("specialties", async (): Promise<Taxon[]> =>
  q<Taxon>(`select * from specialties where is_visible order by sort_order`));

export const getBrands = cached("brands", async (): Promise<Brand[]> =>
  q<Brand>(`select * from brands order by sort_order, name`));

/**
 * Every visible category with the number of published products in it (its
 * sub-categories included), optionally only counting one academic year's
 * student products. Drives the category strips and the sub-category lists.
 */
export type CategoryCount = Category & { products: number };
export const getCategoryCounts = cached("category-counts", async (yearSlug: string | null = null): Promise<CategoryCount[]> =>
  q<CategoryCount>(
    `with recursive closure(anc, des) as (
       select id, id from categories where is_visible
       union all
       select cl.anc, c.id from closure cl join categories c on c.parent_id = cl.des and c.is_visible
     ), memb as (
       select product_id, category_id from product_categories
       union
       select id, primary_category_id from products where primary_category_id is not null
     ), scoped as (
       select p.id from products p
        where p.is_published
          and ($1::text is null or (p.audience in ('student', 'both') and exists (
                select 1 from product_years py join academic_years y on y.id = py.year_id
                 where py.product_id = p.id and y.slug = $1)))
     )
     select c.*, (select count(distinct m.product_id) from closure cl
                    join memb m on m.category_id = cl.des join scoped s on s.id = m.product_id
                   where cl.anc = c.id)::int as products
       from categories c where c.is_visible order by c.sort_order, c.name_en`, [yearSlug]));

/**
 * The Dentists page: every published product except the student-only ones.
 * `specialties`: how many of them each specialty has (its tab in the strip);
 * `categories`: every visible category with how many of them it holds, within
 * the picked specialty if there is one (the "Types" list beside the products).
 */
/** a device that lives in one of the "Setup your clinic" sections (its main category), so it isn't repeated on Dentists */
const CLINIC_DEVICE = `exists (select 1 from categories cc left join categories cp on cp.id = cc.parent_id
                                 where cc.id = p.primary_category_id and (cc.in_clinic_setup or cp.in_clinic_setup))`;

/** Products on the Dentists page: not student-only, and not clinic devices. */
export const getDentistProductIds = cached("dentist-ids", async (): Promise<string[]> =>
  (await q<{ id: string }>(`select p.id from products p where p.is_published and p.audience <> 'student' and not ${CLINIC_DEVICE} order by p.id`)).map((r) => r.id));

/** Everything listed in the "Setup your clinic" sections. */
export const getClinicProductIds = cached("clinic-ids", async (): Promise<string[]> =>
  (await q<{ id: string }>(
    `with secs as (select c.id from categories c left join categories r on r.id = c.parent_id
                    where c.is_visible and (c.in_clinic_setup or (r.in_clinic_setup and r.is_visible)))
     select p.id from products p where p.is_published
        and (p.primary_category_id in (select id from secs)
             or exists (select 1 from product_categories pc where pc.product_id = p.id and pc.category_id in (select id from secs)))
      order by p.id`)).map((r) => r.id));

export const getDentistsTaxonomy = cached("dentists-taxonomy-2", async (specialty: string | null = null) => {
  const [specialties, categories] = await Promise.all([
    q<{ slug: string; products: number }>(
      `select s.slug, count(distinct p.id)::int as products
         from specialties s
         left join product_specialties ps on ps.specialty_id = s.id
         left join products p on p.id = ps.product_id and p.is_published and p.audience <> 'student' and not ${CLINIC_DEVICE}
        where s.is_visible group by s.slug`),
    q<CategoryCount>(
      `with recursive closure(anc, des) as (
         select id, id from categories where is_visible
         union all
         select cl.anc, c.id from closure cl join categories c on c.parent_id = cl.des and c.is_visible
       ), memb as (
         select product_id, category_id from product_categories
         union
         select id, primary_category_id from products where primary_category_id is not null
       ), scoped as (
         select p.id from products p
          where p.is_published and p.audience <> 'student' and not ${CLINIC_DEVICE}
            and ($1::text is null or exists (select 1 from product_specialties ps join specialties s on s.id = ps.specialty_id
                                              where ps.product_id = p.id and s.slug = $1))
       )
       select c.*, (select count(distinct m.product_id) from closure cl
                      join memb m on m.category_id = cl.des join scoped s on s.id = m.product_id
                     where cl.anc = c.id)::int as products
         from categories c where c.is_visible order by c.sort_order, c.name_en`, [specialty]),
  ]);
  return { specialties: Object.fromEntries(specialties.map((s) => [s.slug, s.products])) as Record<string, number>, categories };
});

/** The types shown for dentists, everywhere (menu and page): top-level categories with products, in the dashboard's order. */
export const dentistTypes = (cats: CategoryCount[]) => cats.filter((c) => !c.parent_id && c.products > 0 && c.show_for_dentists !== false);

/** For every specialty, its types with their product counts (the arrow menus on the Dentists page). Same scope as getDentistsTaxonomy. */
export const getSpecialtyTypes = cached("specialty-types", async () =>
  q<{ specialty: string; slug: string; name_en: string; name_ar: string | null; products: number }>(
    `with recursive closure(anc, des) as (
       select id, id from categories where is_visible and parent_id is null and show_for_dentists
       union all
       select cl.anc, c.id from closure cl join categories c on c.parent_id = cl.des and c.is_visible
     ), memb as (
       select product_id, category_id from product_categories
       union
       select id, primary_category_id from products where primary_category_id is not null
     )
     select s.slug as specialty, c.slug, c.name_en, c.name_ar, count(distinct p.id)::int as products
       from specialties s
       join product_specialties ps on ps.specialty_id = s.id
       join products p on p.id = ps.product_id and p.is_published and p.audience <> 'student' and not ${CLINIC_DEVICE}
       join memb m on m.product_id = p.id
       join closure cl on cl.des = m.category_id
       join categories c on c.id = cl.anc
      where s.is_visible group by s.slug, c.id order by c.sort_order, c.name_en`));

export type TaxStat = { count: number; covers: string[] };
export const getTaxonomyCounts = cached("tax-counts", async () => {
  const rows = await q<{ kind: string; slug: string; products: number; covers: string[] | null }>(`select * from taxonomy_counts`);
  const map = { category: {} as Record<string, TaxStat>, specialty: {} as Record<string, TaxStat>, year: {} as Record<string, TaxStat> };
  rows.forEach((r) => {
    (map as Record<string, Record<string, TaxStat>>)[r.kind][r.slug] = { count: Number(r.products), covers: r.covers ?? [] };
  });
  return map;
});

// ---------------- bundles ----------------
export const getBundles = cached("bundles", async (opts: { yearSlug?: string; featured?: boolean; kind?: "kit" | "clinic_setup"; audience?: "student" | "dentist" } = {}): Promise<CatalogBundle[]> =>
  q<CatalogBundle>(
    `select * from catalog_bundles
      where is_published and ($1::text is null or year_slug = $1) and (not $2 or is_featured)
        and kind = coalesce($3, kind) and ($4::text is null or audience::text = $4 or audience = 'both')
      order by year_number nulls last, sort_order`,
    [opts.yearSlug ?? null, Boolean(opts.featured), opts.kind ?? null, opts.audience ?? null],
  ));

export type YearSubject = { id: string; year_id: string; slug: string; name_en: string; name_ar: string | null; description_en: string | null; image_url: string | null; products: number; covers: string[] };
export const getYearSubjects = cached("subjects", async (yearId: string): Promise<YearSubject[]> =>
  q<YearSubject>(
    `select s.id, s.year_id, s.slug, s.name_en, s.name_ar, s.description_en, s.image_url,
            (select count(*) from product_subjects ps join products p on p.id = ps.product_id and p.is_published where ps.subject_id = s.id) as products,
            array(select pi.url from product_subjects ps join products p on p.id = ps.product_id and p.is_published
                  join lateral (select url from product_images i where i.product_id = p.id order by sort_order limit 1) pi on true
                  where ps.subject_id = s.id order by p.is_featured desc, p.sales_count desc limit 3) as covers
       from year_subjects s where s.year_id = $1 order by s.sort_order`, [yearId]));

export type StoreLocation = { id: string; name_en: string; name_ar: string | null; address_en: string | null; phone: string | null; hours_en: string | null; lat: number; lng: number; maps_url: string | null; image_url: string | null };
export const getStoreLocations = cached("locations", async (): Promise<StoreLocation[]> =>
  q<StoreLocation>(`select id, name_en, name_ar, address_en, phone, hours_en, lat, lng, maps_url, image_url from store_locations where is_visible order by sort_order`));

export const getBundle = cache(cached("bundle", async (slug: string) => {
  const b = await one<CatalogBundle>(`select * from catalog_bundles where slug = $1 and is_published`, [slug]);
  if (!b) return null;
  const items = await q<{ id: string; quantity: number; product_id: string; variant_id: string | null; options: Record<string, string> | null }>(
    `select i.id, i.quantity, i.product_id, i.variant_id, v.options
       from bundle_items i left join product_variants v on v.id = i.variant_id
      where i.bundle_id = $1 order by i.sort_order`, [b.id]);
  const products = await getProductsByIds(items.map((i) => i.product_id));
  const resolved: BundleItem[] = items.map((i) => {
    const p = products.find((x) => x.id === i.product_id);
    return p ? { id: i.id, quantity: i.quantity, product: p, variant: i.variant_id && i.options ? { id: i.variant_id, options: i.options } : null } : null;
  }).filter(Boolean) as BundleItem[];
  return { bundle: b, items: resolved };
}));

export const getYearChecklist = cached("checklist", async (yearId: string) =>
  q<{ id: string; label_en: string; label_ar: string | null; product_id: string | null; product_slug: string | null }>(
    `select c.id, c.label_en, c.label_ar, c.product_id, p.slug as product_slug
       from year_checklist_items c left join products p on p.id = c.product_id and p.is_published
      where c.year_id = $1 order by c.sort_order`, [yearId]));

// ---------------- content & settings ----------------
export type DentistsPageSettings = {
  clinic_enabled: boolean; clinic_eyebrow_en: string; clinic_eyebrow_ar: string; clinic_title_en: string; clinic_title_ar: string;
  clinic_text_en: string; clinic_text_ar: string; clinic_image: string | null; collapse_categories: boolean;
};
/** Admin → Students & Dentists pages → Dentists page. Empty texts fall back to these. */
export const DENTISTS_PAGE_DEFAULTS: DentistsPageSettings = {
  clinic_enabled: true,
  clinic_eyebrow_en: "Opening or upgrading a room?", clinic_eyebrow_ar: "بتفتح عيادة أو بتطوّرها؟",
  clinic_title_en: "Equip the whole clinic.", clinic_title_ar: "جهّز العيادة بالكامل.",
  clinic_text_en: "Unit, handpieces, radiology, endo and sterilisation — mapped on a real treatment room.",
  clinic_text_ar: "الوحدة، الهاند بيس، الأشعة، الإندو والتعقيم — على غرفة كشف حقيقية.",
  clinic_image: null,
  collapse_categories: true,
};

export const getSettings = cached("settings", async () => {
  const rows = await q<{ key: string; value: unknown }>(`select key, value from settings where key not like 'private_%'`);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, unknown>;
  return {
    store: (map.store ?? {}) as StoreSettings,
    checkout: (map.checkout ?? { email_required: false }) as { email_required: boolean },
    shipping: (map.shipping ?? {}) as { free_shipping_threshold: number | null },
    paymentMethods: ((map.payment_methods ?? []) as PaymentMethod[]),
    firstOrderOffer: (map.first_order_offer ?? null) as FirstOrderOffer | null,
    deposit: (map.deposit ?? { enabled: false, percent: 20, include_shipping: true, instructions_en: "" }) as DepositSettings,
    homeSections: (map.home_sections ?? {}) as Record<string, boolean>,
    tiktokPixel: (map.tiktok_pixel ?? { ids: [] }) as { ids: string[] },
    metaPixel: (map.meta_pixel ?? { ids: [] }) as { ids: string[] },
    dentistsPage: { ...DENTISTS_PAGE_DEFAULTS, ...((map.dentists_page ?? {}) as Partial<DentistsPageSettings>) },
    homeHero: (map.home_hero ?? {}) as { title_en?: string; title_ar?: string; subtitle_en?: string; subtitle_ar?: string; student_image?: string | null; dentist_image?: string | null; clinic_image?: string | null; happy_clients?: number | null; rating?: number | null },
  };
});

export const getBanners = cached("banners", async (placement: string): Promise<Banner[]> =>
  q<Banner>(
    `select * from banners where placement = $1 and is_active
        and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
      order by sort_order`, [placement]));

export type Feedback = { id: string; author: string | null; role_en: string | null; role_ar: string | null; quote: string | null; image_url: string | null };
/** The homepage wall: visible feedback not limited to its product's page. */
export const getTestimonials = cached("testimonials", async (): Promise<Feedback[]> =>
  q<Feedback>(`select id, author, role_en, role_ar, quote, image_url from testimonials where is_visible and show_on_home order by sort_order`));

/** Feedback photos/messages linked to one product (Admin → Homepage & banners → Customer feedback). */
export const getProductFeedback = cached("product-feedback", async (productId: string): Promise<Feedback[]> =>
  q<Feedback>(`select id, author, role_en, role_ar, quote, image_url from testimonials where is_visible and product_id = $1 order by sort_order limit 24`, [productId]));

export type HandoverPhoto = { id: string; image_url: string; caption_en: string | null; caption_ar: string | null };
/** Homepage "Trusted by Thousands": photos of customers receiving their orders (Admin → Homepage & banners). */
export const getHandoverPhotos = cached("handover-photos", async (): Promise<HandoverPhoto[]> =>
  q<HandoverPhoto>(`select id, image_url, caption_en, caption_ar from handover_photos where is_visible order by sort_order, created_at desc limit 40`));

export type ClinicProject = { id: string; title_en: string; title_ar: string | null; location: string | null; text_en: string | null; text_ar: string | null; image_url: string };
/** Clinics EDS has equipped (Admin → Setup your clinic). */
export const getClinicProjects = cached("clinic-projects", async (): Promise<ClinicProject[]> =>
  q<ClinicProject>(`select id, title_en, title_ar, location, text_en, text_ar, image_url from clinic_projects where is_visible order by sort_order, created_at desc`));

export const getGovernorates = cached("governorates", async () =>
  q<{ id: string; name_en: string; name_ar: string; shipping_fee: number | null }>(
    `select id, name_en, name_ar, shipping_fee from governorates where is_active order by sort_order`));

// ---------------- Students / Dentists page sections (Admin → Page sections) ----------------
export type ShowcaseSection = { id: string; title_en: string; title_ar: string | null; products: CatalogProduct[] };
export const getShowcase = cached("showcase", async (world: "students" | "dentists"): Promise<ShowcaseSection[]> => {
  const sections = await q<{ id: string; title_en: string; title_ar: string | null; product_ids: string[] }>(
    `select id, title_en, title_ar, product_ids from showcase_sections
      where world = $1 and is_published and cardinality(product_ids) > 0 order by sort_order, created_at`, [world]);
  if (!sections.length) return [];
  const ids = [...new Set(sections.flatMap((s) => s.product_ids))];
  const rows = await q<CatalogProduct>(`select ${LIST_COLUMNS} from catalog_products where is_published and id = any($1::uuid[])`, [ids]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return sections
    .map((s) => ({ id: s.id, title_en: s.title_en, title_ar: s.title_ar, products: s.product_ids.map((id) => byId.get(id)).filter((p): p is CatalogProduct => Boolean(p)) }))
    .filter((s) => s.products.length > 0);
});

// ---------------- product feedback (left by customers on delivered orders) ----------------
export type ProductReview = { id: string; rating: number; body: string | null; author_name: string; created_at: string };
export const getProductReviews = cached("reviews", async (productId: string) => {
  const [list, stats] = await Promise.all([
    q<ProductReview>(
      `select id, rating, body, author_name, created_at from product_reviews
        where product_id = $1 and is_published order by created_at desc limit 24`, [productId]),
    one<{ n: number; avg: number | null }>(
      `select count(*)::int as n, round(avg(rating)::numeric, 1)::float as avg from product_reviews where product_id = $1 and is_published`, [productId]),
  ]);
  return { reviews: list, count: stats?.n ?? 0, average: stats?.avg ?? null };
});

/** Every public address, for the sitemap: search engines ask for it often. */
export const getSitemapRows = cached("sitemap", async () =>
  q<{ path: string; updated_at: string | null }>(`
    select '/products/' || slug as path, updated_at from products where is_published
    union all select '/students/' || slug, null from academic_years where is_enabled
    union all select '/dentists/browse?specialty=' || slug, null from specialties where is_visible
    union all select '/categories/' || slug, null from categories where is_visible
    union all select '/bundles/' || slug, updated_at from bundles where is_published
    limit 10000`));
