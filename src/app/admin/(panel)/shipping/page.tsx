import { requireStaffPage } from "@/lib/admin/auth";
import { q } from "@/lib/db";
import { CarrierManager, type CarrierRow } from "@/components/admin/CarrierManager";
import { PageHeader } from "@/components/admin/ui";

export const metadata = { title: "Shipping companies" };

export default async function ShippingAdmin() {
  await requireStaffPage();
  const [carriers, governorates] = await Promise.all([
    q<CarrierRow>(`select c.*, coalesce((select jsonb_agg(jsonb_build_object('governorate_id', r.governorate_id, 'fee', r.fee, 'delivery_time_en', r.delivery_time_en)) from carrier_rates r where r.carrier_id = c.id), '[]'::jsonb) as rates
                     from carriers c order by c.sort_order, c.created_at`),
    q<{ id: string; name_en: string }>(`select id, name_en from governorates order by sort_order`),
  ]);
  return (
    <>
      <PageHeader title="Shipping companies" text="Who delivers, where, and for how much. Customers choose between the companies that cover their governorate. Where none does, the governorate's own fee from Settings is used." />
      <CarrierManager carriers={carriers} governorates={governorates} />
    </>
  );
}
