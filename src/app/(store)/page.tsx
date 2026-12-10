import Link from "next/link";
import { after } from "next/server";
import { ArrowUpRight } from "lucide-react";
import { getCleanBackgrounds, getCutouts, rememberBackgrounds, rememberCutouts } from "@/lib/image-background-store";
import { MotionReady } from "@/components/fx/MotionLayer";
import {
  browseProducts, getBanners, getBundles, getCategories, getGovernorates, getSettings, getStoreLocations, getTaxonomyCounts, getTestimonials, getYears,
} from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import type { CatalogProduct } from "@/lib/types";
import { HeroBanner } from "@/components/home/HeroBanner";
import { Worlds } from "@/components/home/Worlds";
import { BrandFan } from "@/components/home/Showpieces";
import { CategoryCarousel } from "@/components/home/CategoryCarousel";
import { Discovery } from "@/components/home/Discovery";
import { StoreMap } from "@/components/home/StoreMap";
import { BrandStrip, ContactBlock, FeedbackWall, PromoBanner, SaleBand, WhyEds } from "@/components/home/Sections";

const withImage = (list: CatalogProduct[]) => list.filter((p) => p.image_url);
const photoFirst = (list: CatalogProduct[]) => [...withImage(list), ...list.filter((p) => !p.image_url)];

export default async function HomePage() {
  const { t } = await getI18n();
  const [settings, years, stats, categories, clinicBundles, studentPicks, best, newest, sale, promos, slides, feedback, facets, locations] = await Promise.all([
    getSettings(), getYears(), getTaxonomyCounts(), getCategories(), getBundles({ kind: "clinic_setup" }),
    browseProducts({ audience: "student", sort: "featured", per_page: 12 }),
    browseProducts({ sort: "best", per_page: 12 }),
    browseProducts({ sort: "newest", per_page: 12 }),
    browseProducts({ flag: "sale", per_page: 16 }),
    getBanners("home_promo"),
    getBanners("home_hero"),
    getTestimonials(),
    browseProducts({ per_page: 1 }),
    getStoreLocations(),
  ]);
  const governorates = await getGovernorates().catch(() => []);
  const on = (k: string) => settings.homeSections[k] !== false;

  // hero copy (editable in Admin → Content); the last word becomes the serif accent
  const heroTitle = (settings.homeHero.title_en || "Precision Starts Here.").trim();
  const split = heroTitle.lastIndexOf(" ");
  const heroLead = split > 0 ? heroTitle.slice(0, split) : heroTitle;
  const heroAccent = split > 0 ? heroTitle.slice(split + 1) : "";
  const heroSub = settings.homeHero.subtitle_en || "Everything you need to create better smiles.";
  // full-bleed photos from Admin → Banners ("Homepage hero slideshow"); a built-in photo otherwise
  const heroSlides = slides.filter((b) => b.image_url).slice(0, 5)
    .map((b) => ({ src: b.image_url!, alt: pick("en", b.title_en, b.title_ar) || "EDS" }));

  const carouselCats = categories
    .filter((c) => !c.parent_id && (stats.category[c.slug]?.count ?? 0) > 0)
    .sort((a, b) => (stats.category[b.slug]?.count ?? 0) - (stats.category[a.slug]?.count ?? 0))
    .slice(0, 12);
  // each category card lists its own best sellers (photos first)
  const catProducts = await Promise.all(carouselCats.map((c) => browseProducts({ category: c.slug, sort: "best", per_page: 8 })));
  const catCards = carouselCats.map((c, i) => {
    const products = photoFirst(catProducts[i].items).slice(0, 4).map((p) => ({
      id: p.id, slug: p.slug, name: pick("en", p.name_en, p.name_ar), price: p.price, image: p.image_url, in_stock: p.in_stock, has_variants: p.has_variants,
    }));
    const image = c.image_url ?? stats.category[c.slug]?.covers[0] ?? null;
    // photos the card's showcase can use: best sellers first, then the category photo
    const photos = [...products.map((p) => p.image), image].filter((x): x is string => Boolean(x)).slice(0, 4);
    return { href: `/categories/${c.slug}`, title: pick("en", c.name_en, c.name_ar), aka: c.name_ar ?? "", count: stats.category[c.slug]?.count ?? 0, products, photos };
  });
  // the showcase prefers a photo on a white background (checked once and stored), shown
  // as our saved cut-out with the background removed; anything missing is made after
  // this response, so the next visit already has it
  const allPhotos = catCards.flatMap((c) => c.photos);
  const cleanBg = await getCleanBackgrounds(allPhotos);
  const picked = catCards.map((c) => c.photos.find((x) => cleanBg.get(x)) ?? c.photos[0] ?? null);
  const cutouts = await getCutouts(picked.filter((x): x is string => Boolean(x)));
  if (allPhotos.some((u) => !cleanBg.has(u)) || picked.some((u) => u && cleanBg.get(u) && !cutouts.has(u)))
    after(async () => {
      await rememberBackgrounds(allPhotos);
      const clean = await getCleanBackgrounds(allPhotos);
      await rememberCutouts(catCards.map((c) => c.photos.find((x) => clean.get(x)) ?? "").filter(Boolean));
    });
  const carousel = catCards.map((c, i) => {
    const card = { href: c.href, title: c.title, aka: c.aka, count: c.count, products: c.products };
    const src = picked[i];
    if (!src) return { ...card, hero: null };
    const cut = cutouts.get(src);
    return { ...card, hero: cut ? { src: cut.src, cutout: true, transparent: true } : { src, cutout: cleanBg.get(src) === true, transparent: false } };
  });

  const brands = facets.facets.brands.sort((a, b) => b.count - a.count).slice(0, 18)
    .map((b) => ({ id: b.slug, slug: b.slug, name: b.name, logo_url: null, is_featured: false }));

  const show = (p: CatalogProduct) => ({ slug: p.slug, name: pick("en", p.name_en, p.name_ar), price: p.price, image: p.image_url });

  // photos for the Students / Dentists / Clinic setup cards: Admin → Content, built-in photos otherwise
  const hh = settings.homeHero;

  // brand fan: the five biggest brands, each with its best seller
  const fanBrands = facets.facets.brands.filter((b) => b.count > 0).sort((a, b) => b.count - a.count).slice(0, 5);
  const fanTops = await Promise.all(fanBrands.map((b) => browseProducts({ brand: b.slug, sort: "best", per_page: 4 })));
  const fan = fanBrands.map((b, k) => {
    const top = withImage(fanTops[k].items)[0];
    return { slug: b.slug, name: b.name, count: b.count, product: top ? show(top) : null };
  });

  return (
    <>
      <HeroBanner lead={heroLead} accent={heroAccent} subtitle={heroSub} slides={heroSlides}
        stats={{ products: facets.total, brands: facets.facets.brands.length, categories: categories.filter((c) => !c.parent_id).length }}
        proof={{ clients: hh.happy_clients ?? null, rating: hh.rating ?? null, avatars: feedback.map((f) => f.image_url).filter((x): x is string => Boolean(x)) }} />

      <Worlds
        studentImage={hh.student_image || "/home/door-students.webp"}
        dentistImage={hh.dentist_image || "/home/door-dentists.webp"}
        clinicImage={hh.clinic_image || "/home/door-clinic.webp"}
        years={years.map((y) => ({ slug: y.slug, number: y.number, name: pick("en", y.name_en, y.name_ar) }))}
        dentistCats={categories
          .filter((c) => !c.parent_id && c.show_for_dentists !== false && (stats.category[c.slug]?.count ?? 0) > 0)
          .map((c) => ({ slug: c.slug, name: pick("en", c.name_en, c.name_ar) }))}
        clinicCount={clinicBundles.length}
      />

      {on("categories") && carousel.length > 0 && (
        <section className="on-dark relative isolate text-white" aria-labelledby="cat-title">
          <CategoryCarousel items={carousel} heading={
            <div className="container-x relative z-10 flex flex-wrap items-end justify-between gap-3 pt-8 sm:pt-12">
              <div>
                <p className="eyebrow mb-2">Shop by category</p>
                <h2 id="cat-title" className="display text-[clamp(2rem,min(4vw,6.5svh),3.4rem)] leading-[0.95]">
                  Browse by <span className="text-teal">category</span>
                </h2>
              </div>
              <Link href="/shop" className="btn btn-outline-light max-sm:hidden">Shop all products <ArrowUpRight className="size-4" /></Link>
            </div>
          } />
        </section>
      )}

      {on("sale") && <SaleBand products={photoFirst(sale.items)} t={t} locale="en" />}

      <Discovery
        tabs={[
          { id: "best", label: "Best sellers", href: "/shop?sort=best", products: photoFirst(best.items) },
          { id: "new", label: "New arrivals", href: "/shop?sort=newest", products: photoFirst(newest.items) },
          { id: "students", label: "Student picks", href: "/shop?audience=student", products: photoFirst(studentPicks.items).slice(0, 7) },
        ]}
      />

      {on("brands") && <BrandStrip brands={brands} title={t.home.brandsTitle} fan={<BrandFan brands={fan} />} />}
      {on("testimonials") && <FeedbackWall items={feedback} />}

      {on("why") && <WhyEds t={t} />}
      {on("promo") && promos[0] && <PromoBanner banner={promos[0]} locale="en" />}
      {on("contact") && <ContactBlock store={settings.store} t={t} locale="en" />}
      {on("map") && <StoreMap locations={locations} stats={[
        { value: `${facets.total}+`, label: "products in the catalogue" },
        { value: String(facets.facets.brands.length), label: "brands across the catalogue" },
        { value: String(categories.filter((c) => !c.parent_id).length), label: "product categories" },
        ...(governorates.length ? [{ value: String(governorates.length), label: "governorates we deliver to" }] : []),
      ]} />}
      <MotionReady />
    </>
  );
}
