import Link from "next/link";
import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { ReviewRowActions } from "@/components/admin/ReviewRowActions";

export const metadata = { title: "Customer reviews" };

export default async function ReviewsAdmin() {
  await requireStaffPage();
  const rows = await q<{ id: string; rating: number; body: string | null; author_name: string; is_published: boolean; created_at: string;
    product_name: string | null; product_slug: string | null; order_id: string; order_number: string }>(
    `select r.id, r.rating, r.body, r.author_name, r.is_published, r.created_at,
            coalesce(p.name_en, p.name_ar) as product_name, p.slug as product_slug, o.id as order_id, o.order_number
       from product_reviews r join orders o on o.id = r.order_id left join products p on p.id = r.product_id
      order by r.created_at desc limit 500`);
  return (
    <>
      <PageHeader title="Customer reviews"
        text="Stars and comments customers leave from their order page once it is delivered. They show on the product page right away; hide any you don't want shown." />
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-cloud/60 text-left text-xs text-muted"><tr>
            <th className="px-4 py-3 font-medium">Product</th><th className="font-medium">Stars</th><th className="font-medium">Comment</th><th className="font-medium">Customer</th><th className="font-medium">Order</th><th className="px-4 font-medium" />
          </tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className={r.is_published ? "" : "opacity-60"}>
                <td className="max-w-56 px-4 py-3">{r.product_slug ? <Link href={`/products/${r.product_slug}`} target="_blank" className="hover:text-navy hover:underline">{r.product_name}</Link> : <span className="text-muted">Deleted product</span>}</td>
                <td className="whitespace-nowrap text-amber-500" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></td>
                <td className="max-w-md py-3 pe-4 [overflow-wrap:anywhere]" dir="auto">{r.body ?? <span className="text-muted">—</span>}</td>
                <td className="whitespace-nowrap">{r.author_name}</td>
                <td className="whitespace-nowrap"><Link href={`/admin/orders/${r.order_id}`} className="hover:text-navy hover:underline">{r.order_number}</Link></td>
                <td className="px-4"><ReviewRowActions id={r.id} published={r.is_published} /></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="py-12 text-center text-muted">No reviews yet. Customers can rate their products from the order page once you mark the order as delivered.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
