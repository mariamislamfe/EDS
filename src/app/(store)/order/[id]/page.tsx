import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { getSettings } from "@/lib/catalog";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { one, q } from "@/lib/db";
import { OrderDetail, type OrderData } from "@/components/checkout/OrderDetail";
import { EmptyState } from "@/components/ui/Section";
import { getCustomer } from "@/lib/customer/auth";
import { RateOrder } from "@/components/checkout/RateOrder";
import Link from "next/link";
import { PayBox } from "@/components/checkout/PayBox";
import { paymobReady } from "@/lib/paymob";

export const metadata: Metadata = { robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ token?: string; payment?: string }> };

type Money = { deposit: number; paid: number; carrier_name: string | null; tracking_number: string | null; shipment_status: string | null; tracking_url: string | null; last: string | null };

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ id }, { token, payment }, { t, locale }] = await Promise.all([params, searchParams, getI18n()]);
  const ids = z.object({ id: z.string().uuid(), token: z.string().uuid() }).safeParse({ id, token });
  let data: OrderData | null = null;
  if (ids.success) {
    const row = await one<{ r: OrderData | null }>(`select public.get_order_public($1::uuid, $2::uuid) as r`, [ids.data.id, ids.data.token]);
    data = row?.r ?? null;
  }
  if (!data) {
    return <div className="container-x py-20"><EmptyState title={t.order.notFound} /></div>;
  }
  const delivered = data.order.status === "delivered";
  const [settings, me, rated, money] = await Promise.all([
    getSettings(), getCustomer(),
    delivered ? q<{ product_id: string; rating: number }>(`select product_id, rating from product_reviews where order_id = $1`, [id]) : Promise.resolve([]),
    one<Money>(`select o.deposit_required as deposit, o.paid_total as paid, o.carrier_name, o.tracking_number, o.shipment_status, c.tracking_url,
                  (select p.status from order_payments p where p.order_id = o.id and p.provider = 'paymob' order by p.created_at desc limit 1) as last
             from orders o left join carriers c on c.id = o.carrier_id where o.id = $1`, [id]),
  ]);
  const total = Number(data.order.total), due = Math.max(0, (money?.deposit ?? 0) - (money?.paid ?? 0));
  const closed = data.order.status === "cancelled" || data.order.status === "refunded";
  const trackUrl = money?.tracking_url && money.tracking_number ? money.tracking_url.replace("{number}", encodeURIComponent(money.tracking_number)) : null;
  // each product once (an order can hold the same product in several options)
  const rateable = [...new Map(data.items.filter((i) => i.product_id).map((i) => [i.product_id!, { product_id: i.product_id!, name: i.name, image_url: i.image_url }])).values()];
  const pm = settings.paymentMethods.find((m) => m.id === data!.order.payment_method);
  const instructions = pm ? pick(locale, pm.instructions_en, pm.instructions_ar) : "";

  return (
    <div className="container-x pb-10 pt-12">
      <div className="mb-10 flex flex-col gap-3">
        <CheckCircle2 className="size-12 text-teal" strokeWidth={1.5} />
        <h1 className="text-[clamp(2rem,4.5vw,3.2rem)] font-bold leading-none tracking-[-0.03em] rtl:leading-tight rtl:tracking-normal">{t.order.thanks}</h1>
        <p className="max-w-xl text-lg text-muted">{due > 0 && !closed ? "We've saved your order. It is confirmed once the first payment arrives." : t.order.received}</p>
        {instructions && pm?.id !== "cod" && <p className="max-w-xl whitespace-pre-line rounded-2xl bg-mist p-4 text-navy">{instructions}</p>}
        {me ? (
          <p className="text-sm text-muted">This order is saved in <Link href="/account" className="text-teal-strong underline underline-offset-4">your account</Link>, with all your previous orders.</p>
        ) : <p className="text-sm text-muted">{t.order.trackHint}</p>}
      </div>
      {money && (money.deposit > 0 || money.paid > 0) && (
        <PayBox id={id} token={token!} total={total} paid={money.paid} deposit={money.deposit} online={paymobReady} cod={data.order.payment_method === "cod"}
          last={money.last} returned={payment === "return"} instructions={settings.deposit.instructions_en} closed={closed} />
      )}
      {(money?.tracking_number || money?.shipment_status || (money?.carrier_name && data.order.status === "shipped")) && (
        <p className="mb-8 rounded-2xl bg-mist p-4 text-navy">
          {money.carrier_name && <>Delivered by <strong>{money.carrier_name}</strong>. </>}{money.shipment_status && <>{money.shipment_status}. </>}
          {money.tracking_number && <>Tracking number <span dir="ltr" className="font-medium">{trackUrl ? <a href={trackUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{money.tracking_number}</a> : money.tracking_number}</span></>}
        </p>
      )}
      <OrderDetail data={data} t={t} locale={locale} paymentLabel={pm ? pick(locale, pm.label_en, pm.label_ar) : data.order.payment_method} />
      {delivered && (
        <RateOrder orderId={id} token={token!} items={rateable} rated={Object.fromEntries(rated.map((r) => [r.product_id, r.rating]))} />
      )}
    </div>
  );
}
