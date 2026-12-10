import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { ShowcaseManager, type ShowcaseRow } from "@/components/admin/ShowcaseManager";

export const metadata = { title: "Students page" };

export default async function PageSectionsAdmin() {
  await requireStaffPage();
  const rows = await q<{ world: "students" | "dentists"; title_en: string; title_ar: string | null; is_published: boolean;
    products: { id: string; name: string; image: string | null; price: number; published: boolean }[] }>(
    `select s.world, s.title_en, s.title_ar, s.is_published,
            coalesce((select json_agg(json_build_object('id', p.id, 'name', coalesce(p.name_en, p.name_ar), 'price', p.price, 'published', p.is_published,
                        'image', (select url from product_images i where i.product_id = p.id order by sort_order limit 1)) order by k.n)
                        from unnest(s.product_ids) with ordinality k(id, n) join products p on p.id = k.id), '[]') as products
       from showcase_sections s where s.world = 'students' order by s.world, s.sort_order, s.created_at`);
  const pick = (w: "students" | "dentists"): ShowcaseRow[] => rows.filter((r) => r.world === w)
    .map((r) => ({ title_en: r.title_en, title_ar: r.title_ar ?? "", is_published: r.is_published, products: r.products.map((p) => ({ ...p, price: Number(p.price) })) }));
  return (
    <>
      <PageHeader title="Students page"
        text="Build the product sections of the Students page: each section is a heading with the products you pick under it, in the order you set. The Dentists page needs no setup: it lists every product that isn't student-only, filtered by the specialties and categories you give each product." />
      <ShowcaseManager students={pick("students")} />
    </>
  );
}
