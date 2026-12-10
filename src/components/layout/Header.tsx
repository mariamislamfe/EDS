import Image from "next/image";
import Link from "next/link";
import { getBundles, getCategoryCounts, getSettings, getSpecialties, getTaxonomyCounts, getYears } from "@/lib/catalog";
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
  const [years, specialties, categories, settings, stats, packages] = await Promise.all([
    safe(getYears(), []), safe(getSpecialties(), []), safe(getCategoryCounts(), []),
    safe(getSettings(), null), safe(getTaxonomyCounts(), emptyStats), safe(getBundles({ kind: "clinic_setup" }), []),
  ]);
  const ann = settings?.announcement;
  const annText = ann?.enabled ? pick(locale, ann.text_en, ann.text_ar) : "";
  const topCats = categories.filter((c) => !c.parent_id && c.products > 0);

  const navYears = years.map((y) => ({
    slug: y.slug, name: pick(locale, y.name_en, y.name_ar), number: y.number,
    tagline: pick(locale, y.tagline_en, y.tagline_ar), count: stats.year[y.slug]?.count ?? 0,
  }));
  const navSpecs = specialties.map((s) => ({ slug: s.slug, name: pick(locale, s.name_en, s.name_ar) }));
  const toItem = (c: (typeof topCats)[number]) => ({
    slug: c.slug, name: pick(locale, c.name_en, c.name_ar),
    count: c.products, cover: c.image_url ?? stats.category[c.slug]?.covers[0] ?? null,
  });
  // Dentists → its category strip; Setup your clinic → its own categories (Admin → Categories)
  const dentistCats = topCats.filter((c) => c.show_for_dentists !== false).map(toItem);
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
      {annText && <AnnouncementBar text={annText} href={ann?.href ?? null} />}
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

          <nav aria-label="Main" className="h-full lg:ms-4 xl:ms-8">
            <MainNav years={navYears} specialties={navSpecs} dentistCats={dentistCats} clinicCats={clinicCats} packages={navPackages} />
          </nav>

          <HeaderActions />
        </div>
      </HeaderShell>
    </>
  );
}

/**
 * Announcement bar (Admin → Content): the message scrolls across in a loop and
 * pauses under the pointer. The track holds two identical halves wider than any
 * screen, so moving it by -50% loops seamlessly. Screen readers get the text
 * once; under reduced motion it stands still.
 */
function AnnouncementBar({ text, href }: { text: string; href: string | null }) {
  const unit = text.length * 7.5 + 56;                     // ≈ px per message + separator
  const copies = Math.max(4, Math.ceil(2600 / unit));      // each half outruns a 2560 px screen
  const speed = `${Math.round((copies * unit) / 55)}s`;    // ≈ 55 px per second
  const half = (k: number) => (
    <span key={k} className="flex shrink-0 items-center">
      {Array.from({ length: copies }, (_, i) => (
        <span key={i} className="flex items-center whitespace-nowrap">
          <span className="font-medium tracking-[0.02em]">{text}</span>
          <span className="mx-6 size-1.5 rounded-full bg-teal" />
        </span>
      ))}
    </span>
  );
  const track = (
    <span aria-hidden className="marquee" dir="ltr" style={{ "--marquee-speed": speed } as React.CSSProperties}>
      {half(0)}{half(1)}
    </span>
  );
  return (
    <div className="overflow-hidden bg-navy-deep text-[0.8rem] text-white">
      {href ? (
        <Link href={href} className="block py-2 hover:text-teal">
          <span className="sr-only">{text}</span>{track}
        </Link>
      ) : (
        <p className="py-2"><span className="sr-only">{text}</span>{track}</p>
      )}
    </div>
  );
}
