import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { loadEntityRows, loadOptions } from "@/components/admin/EntityPage";
import { EntityManager } from "@/components/admin/EntityManager";
import { HeroForm, SectionsForm } from "@/components/admin/SettingsForms";
import { PageHeader } from "@/components/admin/ui";

export const metadata = { title: "Website content" };

export default async function ContentAdmin() {
  await requireStaffPage();
  const [settings, banners, testimonials, branches, options, handovers] = await Promise.all([
    q<{ key: string; value: unknown }>(`select key, value from settings where key = any($1)`, [["home_hero", "home_sections"]]),
    loadEntityRows("banners"),
    loadEntityRows("testimonials"),
    loadEntityRows("store_locations"),
    loadOptions(),
    loadEntityRows("handover_photos").catch(() => []),
  ]);
  const get = <T,>(k: string, fallback: T) => ((settings ?? []).find((s) => s.key === k)?.value as T) ?? fallback;
  return (
    <>
      <PageHeader title="Website content" text="Homepage copy, banners and testimonials. Changes appear on the storefront right after saving." />
      <div className="flex flex-col gap-6">
        <HeroForm value={get("home_hero", {})} />
        <SectionsForm value={get("home_sections", {})} />
        <div>
          <h2 className="mb-1 mt-6 text-xl font-semibold">Banners</h2>
          <p className="mb-2 text-sm text-muted">
            <strong>Homepage hero slideshow</strong>: add several banners with placement “Homepage hero slideshow” — only their images are used; they cross-fade behind the same headline (wide photos, at least 2000px, work best).
            Also: the homepage promotional banner and the hero of the Students and Dentists pages.
          </p>
          <EntityManager entity="banners" rows={banners} />
        </div>
        <div>
          <h2 className="mb-1 mt-6 text-xl font-semibold">Handover photos (“Trusted by Thousands”)</h2>
          <p className="mb-2 text-sm text-muted">Photos of customers receiving their tools and equipment, shown on the homepage. The section stays hidden until there is at least one visible photo. Only publish photos you have permission to share.</p>
          <EntityManager entity="handover_photos" rows={handovers} />
        </div>
        <div>
          <h2 className="mb-1 mt-6 text-xl font-semibold">Customer feedback</h2>
          <p className="mb-2 text-sm text-muted">Upload a photo or screenshot of each piece of feedback. Pick a <strong>product</strong> to show it on that product&apos;s page. Only publish real feedback.</p>
          <EntityManager entity="testimonials" rows={testimonials} options={{ products: options.products }} />
        </div>
        <div>
          <h2 className="mb-1 mt-6 text-xl font-semibold">Store branches (map)</h2>
          <p className="mb-2 text-sm text-muted">Shown as pins on the map at the bottom of the homepage. Tapping a pin opens the branch in Google Maps.</p>
          <EntityManager entity="store_locations" rows={branches} />
        </div>
      </div>
    </>
  );
}
