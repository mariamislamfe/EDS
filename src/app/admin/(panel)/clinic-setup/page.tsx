import Link from "next/link";
import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { loadEntityRows } from "@/components/admin/EntityPage";
import { EntityManager } from "@/components/admin/EntityManager";
import { PageHeader } from "@/components/admin/ui";

export const metadata = { title: "Setup your clinic" };

export default async function ClinicSetupAdmin() {
  await requireStaffPage();
  const [projects, cats, packages, reviews] = await Promise.all([
    loadEntityRows("clinic_projects"),
    q<{ name_en: string }>(`select name_en from categories where in_clinic_setup and parent_id is null and is_visible order by sort_order, name_en`),
    q<{ n: number }>(`select count(*)::int as n from bundles where kind = 'clinic_setup'`),
    loadEntityRows("clinic_reviews").catch(() => []),
  ]);
  return (
    <>
      <PageHeader title="Setup your clinic" text="The “Setup your clinic” page and menu: its categories, its packages and photos of clinics you have equipped." />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold">Sections ({cats.length})</h2>
          <p className="mt-1 text-sm text-muted">
            {cats.length ? cats.map((c) => c.name_en).join(" · ") : "None yet."}
          </p>
          <p className="mt-3 text-sm text-muted">
            To put a device in a section, open it in <Link href="/admin/products" className="font-medium text-navy underline">Products</Link> and add the section to its categories.
            To add or rename a section, use <Link href="/admin/categories" className="font-medium text-navy underline">Categories</Link> and its switch “Show in Setup your clinic”.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold">Packages ({packages[0]?.n ?? 0})</h2>
          <p className="mt-3 text-sm text-muted">
            In <Link href="/admin/bundles" className="font-medium text-navy underline">Bundles &amp; clinic packages</Link>, create a bundle with the type “Clinic setup package”: title, items, price, photo and who it is for. The packages block appears on the page as soon as one is published.
          </p>
        </div>
      </div>
      <div className="mt-8">
        <h2 className="mb-1 text-xl font-semibold">Clinics we equipped</h2>
        <p className="mb-2 text-sm text-muted">Photos of finished clinics, shown as a gallery on the Setup your clinic page. One entry per photo.</p>
        <EntityManager entity="clinic_projects" rows={projects} />
      </div>
      <div className="mt-8">
        <h2 className="mb-1 text-xl font-semibold">Dentist reviews</h2>
        <p className="mb-2 text-sm text-muted">Reviews with photos of dentists receiving their clinic or equipment, shown low on the page. Hidden while there are none.</p>
        <EntityManager entity="clinic_reviews" rows={reviews} />
      </div>
    </>
  );
}
