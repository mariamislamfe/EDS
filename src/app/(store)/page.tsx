import { MotionReady } from "@/components/fx/MotionLayer";
import { browseProducts, getBanners, getHomeReviews, getSettings } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import type { CatalogProduct } from "@/lib/types";
import { BestSellers, CategoryTiles, Journeys, LandingHero, OfferBanner, Reviews, WhyEds } from "@/components/home/Landing";

/* The homepage, laid out and illustrated as in the EDS design. */

const L = "/home/landing";
const DEFAULT_HERO = { src: `${L}/hero-hd.webp`, alt: "Dental mirror and explorers" };

// the six tiles of the design, each opening the matching part of the store
const TILES = [
  { title: "Operative Instruments", href: "/categories/operative-instruments", image: `${L}/cat-operative-hd.webp` },
  { title: "Endodontic Instruments", href: "/categories/endodontic-supplies", image: `${L}/cat-endodontic-hd.webp` },
  { title: "Orthodontic Supplies", href: "/dentists?specialty=orthodontics", image: `${L}/cat-orthodontic-hd.webp` },
  { title: "Prosthodontic Supplies", href: "/categories/fixed-prosthodontics", image: `${L}/cat-prosthodontic-hd.webp` },
  { title: "Dental Materials", href: "/categories/composites", image: `${L}/cat-materials-hd.webp` },
  { title: "Implants & Surgery", href: "/dentists?specialty=implantology", image: `${L}/cat-implants-hd.webp` },
];

const photoFirst = (list: CatalogProduct[]) => [...list.filter((p) => p.image_url), ...list.filter((p) => !p.image_url)];

export default async function HomePage() {
  const { t } = await getI18n();
  const [settings, best, sale, promos, slides, reviews] = await Promise.all([
    getSettings(),
    browseProducts({ sort: "best", per_page: 8 }),
    browseProducts({ flag: "sale", per_page: 24 }),
    getBanners("home_promo"),
    getBanners("home_hero"),
    getHomeReviews().catch(() => []),
  ]);
  const on = (k: string) => settings.homeSections[k] !== false;
  const hh = settings.homeHero;

  // hero copy: Admin → Homepage & banners; extra photos: Admin → Banners → "Homepage hero slideshow"
  const heroSlides = [DEFAULT_HERO, ...slides.filter((b) => b.image_url).slice(0, 4).map((b) => ({ src: b.image_url!, alt: pick("en", b.title_en, b.title_ar) || "EDS" }))];

  // the offer headline is the deepest real discount, unless a promo banner says otherwise
  const maxOff = sale.items.reduce((m, p) => (p.compare_at_price && p.compare_at_price > p.price ? Math.max(m, Math.round(100 * (1 - p.price / p.compare_at_price))) : m), 0);
  const promo = promos[0];

  return (
    <>
      <LandingHero title={(hh.title_en || "Precision Starts Here.").trim()}
        subtitle={hh.subtitle_en || "Premium Dental Supplies for Students, Dentists & Clinics."}
        slides={heroSlides} videoUrl={hh.video_url || "/about"} />

      <Journeys items={[
        { world: "students", href: "/students", title: "Students", tagline: "Learn · Practice · Grow", image: hh.student_image || `${L}/journey-students-hd.webp` },
        { world: "dentists", href: "/dentists", title: "Dentists", tagline: "Explore · Equip · Excel", image: hh.dentist_image || `${L}/journey-dentists-hd.webp` },
        { world: "clinic", href: "/clinic-setup", title: "Clinic Setup", tagline: "Build · Equip · Care", image: hh.clinic_image || "/home/door-clinic.webp" },
      ]} />

      {on("categories") && <CategoryTiles items={TILES} />}

      {on("promo") && (promo || maxOff > 0) && (
        <OfferBanner
          title={pick("en", promo?.title_en ?? null, promo?.title_ar ?? null) || `Up to ${maxOff}% OFF`}
          subtitle={pick("en", promo?.subtitle_en ?? null, promo?.subtitle_ar ?? null) || "On Selected Brands"}
          cta={pick("en", promo?.cta_label_en ?? null, promo?.cta_label_ar ?? null) || "Shop Deals"}
          href={promo?.cta_href || "/offers"}
          image={promo?.image_url || `${L}/offer-implant-hd.webp`} />
      )}

      {on("best_sellers") && <BestSellers products={photoFirst(best.items)} locale="en" from={t.common.from} />}
      {on("why") && <WhyEds />}
      {on("testimonials") && <Reviews items={reviews} />}
      <MotionReady />
    </>
  );
}
