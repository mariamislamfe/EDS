import Image from "next/image";
import Link from "next/link";
import { dentistTypes, getBundles, getCategoryCounts, getDentistsTaxonomy, getSpecialties, getTaxonomyCounts, getYears } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { HeaderActions } from "./HeaderActions";
import { MobileMenu } from "./MobileMenu";
import { MainNav } from "./MainNav";
import { HeaderShell } from "./HeaderShell";

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try { return await p; } catch { return fallback; }
}

const emptyStats = { category: {}, specialty: {}, year: {} } as Awaited<ReturnType<typeof getTaxonomyCounts>>;

export async function Header() {
  const { locale, t } = await getI18n();
  const [years, specialties, categories, stats, packages, dentists] = await Promise.all([
    safe(getYears(), []), safe(getSpecialties(), []), safe(getCategoryCounts(), []),
    safe(getTaxonomyCounts(), emptyStats), safe(getBundles({ kind: "clinic_setup" }), []),
    safe(getDentistsTaxonomy(null), { specialties: {}, categories: [] }),
  ]);

  const navYears = years.map((y) => ({
    slug: y.slug, name: pick(locale, y.name_en, y.name_ar), number: y.number,
    tagline: pick(locale, y.tagline_en, y.tagline_ar), count: stats.year[y.slug]?.count ?? 0,
  }));
  const navSpecs = specialties.map((s) => ({ slug: s.slug, name: pick(locale, s.name_en, s.name_ar), count: dentists.specialties[s.slug] ?? 0 }));
  const toItem = (c: (typeof categories)[number]) => ({
    slug: c.slug, name: pick(locale, c.name_en, c.name_ar),
    count: c.products, cover: c.image_url ?? stats.category[c.slug]?.covers[0] ?? null,
  });
  // the same list, order and counts as the Dentists page; Setup your clinic → its own categories (Admin → Categories)
  const dentistCats = dentistTypes(dentists.categories).map(toItem);
  // the clinic's device sections show even before they have products
  const clinicCats = categories.filter((c) => !c.parent_id && c.in_clinic_setup).map(toItem);
  const navPackages = packages.slice(0, 3).map((b) => ({
    slug: b.slug, name: pick(locale, b.name_en, b.name_ar), image: b.image_url, price: b.effective_price, items: b.item_count,
  }));

  return (
    <>
      <a href="#main" className="sr-only z-[100] rounded-full bg-navy px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {t.nav.skip}
      </a>
      <HeaderShell>
        <div className="container-x flex h-16 items-center gap-4 lg:h-[4.75rem]">
          <MobileMenu
            t={t}
            years={navYears.map(({ slug, name }) => ({ slug, name }))}
            specialties={navSpecs}
            clinicCats={clinicCats.map(({ slug, name }) => ({ slug, name }))}
          />
          {/* the name is set like the home hero: the headline's tight semibold, the pill's medium */}
          <Link href="/" className="hdr-cap flex shrink-0 items-center gap-2 rounded-full" aria-label="EDS — Al Esraa Dental Store, home">
            <Image src="/brand/eds-mark.png" alt="" width={44} height={44} priority className="size-8 lg:size-9" />
            <span className="flex flex-col gap-0.5 leading-none">
              <span className="display text-[1.12rem] font-semibold leading-[0.92] tracking-[-0.055em]">EDS</span>
              <span className="hidden text-[0.68rem] font-medium tracking-[-0.01em] text-muted sm:block">Al Esraa Dental Store</span>
            </span>
          </Link>

          <nav aria-label="Main" className="h-full xl:ms-6">
            <MainNav years={navYears} specialties={navSpecs} dentistCats={dentistCats} clinicCats={clinicCats} packages={navPackages} />
          </nav>

          <HeaderActions />
        </div>
      </HeaderShell>
    </>
  );
}
