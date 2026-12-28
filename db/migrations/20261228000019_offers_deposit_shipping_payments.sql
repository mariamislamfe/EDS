-- First-order offer, mandatory deposit, online payments and shipping companies.
-- Everything new starts switched off, so existing orders and checkout behave as before until the owner turns it on.

-- ---------- settings ----------
insert into public.settings (key, value) values
  ('first_order_offer', '{"enabled":false,"kind":"percent","percent":10,"title_en":"10% off your first order","text_en":"Create your free account and the discount is added to your first order automatically.","button_en":"Create my account","image_url":null}'),
  ('deposit', '{"enabled":false,"percent":20,"include_shipping":true,"instructions_en":""}')
on conflict (key) do nothing;

update public.settings
   set value = value || '[{"id":"paymob","enabled":false,"label_en":"Pay online in full","label_ar":"ادفع أونلاين بالكامل","instructions_en":"","instructions_ar":""}]'::jsonb
 where key = 'payment_methods' and jsonb_typeof(value) = 'array'
   and not exists (select 1 from jsonb_array_elements(value) m where m->>'id' = 'paymob');

-- ---------- shipping companies ----------
create table if not exists public.carriers (
  id uuid primary key default gen_random_uuid(),
  name_en text not null, name_ar text, logo_url text,
  integration text not null default 'manual' check (integration in ('manual','aramex')),
  delivery_time_en text, tracking_url text, notes text,
  is_active boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.carrier_rates (
  carrier_id uuid not null references public.carriers(id) on delete cascade,
  governorate_id uuid not null references public.governorates(id) on delete cascade,
  fee numeric(10,2) check (fee >= 0),                -- null: covered, price confirmed by phone
  delivery_time_en text,
  primary key (carrier_id, governorate_id)
);
insert into public.carriers (name_en, name_ar, integration, sort_order)
select 'Aramex', 'أرامكس', 'aramex', 0 where not exists (select 1 from public.carriers);

-- ---------- orders ----------
alter type public.payment_status add value if not exists 'partially_paid';
alter table public.orders
  add column if not exists deposit_required numeric(12,2) not null default 0,
  add column if not exists paid_total numeric(12,2) not null default 0,
  add column if not exists offer_kind text,
  add column if not exists carrier_id uuid references public.carriers(id) on delete set null,
  add column if not exists carrier_name text,
  add column if not exists tracking_number text,
  add column if not exists shipment_status text;
-- orders already marked paid stay fully paid
update public.orders set paid_total = total where payment_status::text = 'paid' and paid_total = 0;

create table if not exists public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,                             -- paymob | manual
  kind text not null check (kind in ('deposit','full','balance','manual')),
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  provider_ref text,                                  -- the provider's transaction id
  checkout_url text,
  note text, created_by text,
  created_at timestamptz not null default now(), settled_at timestamptz
);
create index if not exists order_payments_order_idx on public.order_payments (order_id, created_at);
create unique index if not exists order_payments_ref_idx on public.order_payments (provider, provider_ref) where provider_ref is not null;
create index if not exists orders_phone_key_idx on public.orders (right(regexp_replace(phone, '\D', '', 'g'), 10));

-- paid_total and payment_status always follow the payments list
create or replace function public.sync_order_payment(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_paid numeric; v_ref numeric;
begin
  select coalesce(sum(amount) filter (where status = 'paid'), 0), coalesce(sum(amount) filter (where status = 'refunded'), 0)
    into v_paid, v_ref from public.order_payments where order_id = p_order;
  update public.orders set paid_total = v_paid,
    payment_status = (case when v_paid >= total and total > 0 then 'paid' when v_paid > 0 then 'partially_paid'
                           when v_ref > 0 then 'refunded' else 'unpaid' end)::public.payment_status
  where id = p_order;
end $$;

/* The provider's verified answer for one payment. Safe to call any number of times: a paid payment never changes back to failed. */
create or replace function public.settle_payment(p_payment uuid, p_ref text, p_result text, p_amount numeric) returns text
language plpgsql security definer set search_path = public as $$
declare pay public.order_payments; v_order uuid;
begin
  select order_id into v_order from public.order_payments where id = p_payment;
  if not found then return 'unknown'; end if;
  perform 1 from public.orders where id = v_order for update;
  select * into pay from public.order_payments where id = p_payment for update;
  if p_result = 'refunded' then
    if pay.status <> 'paid' then return 'ignored'; end if;
    if p_amount is distinct from pay.amount then return 'partial_refund'; end if;
    update public.order_payments set status = 'refunded', settled_at = now() where id = pay.id;
  elsif pay.status in ('paid','refunded') then return 'already';
  elsif p_result = 'paid' then
    if p_amount is distinct from pay.amount then return 'amount_mismatch'; end if;
    update public.order_payments set status = 'paid', provider_ref = p_ref, settled_at = now() where id = pay.id;
  elsif p_result = 'failed' then
    update public.order_payments set status = 'failed', provider_ref = p_ref, settled_at = now() where id = pay.id;
  else return 'ignored';
  end if;
  perform public.sync_order_payment(pay.order_id);
  return p_result;
end $$;

/* Money the staff received themselves (bank transfer, cash on delivery...). */
create or replace function public.record_manual_payment(p_order uuid, p_amount numeric, p_note text, p_actor text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.total - o.paid_total then raise exception 'bad_amount'; end if;
  -- an order paid before payments were listed keeps its amount
  if o.paid_total > 0 and not exists (select 1 from public.order_payments where order_id = o.id and status = 'paid') then
    insert into public.order_payments (order_id, provider, kind, amount, status, note, settled_at)
    values (o.id, 'manual', 'manual', o.paid_total, 'paid', 'Recorded earlier', now());
  end if;
  insert into public.order_payments (order_id, provider, kind, amount, status, note, created_by, settled_at)
  values (o.id, 'manual', 'manual', p_amount, 'paid', nullif(trim(p_note), ''), p_actor, now());
  perform public.sync_order_payment(o.id);
end $$;

/* Shipping company, tracking and (once known) the shipping price of an order. */
create or replace function public.set_order_shipping(p_order uuid, p_carrier uuid, p_tracking text, p_shipment text, p_fee numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_fee < 0 then raise exception 'bad_amount'; end if;
  update public.orders o set
    carrier_id = p_carrier, carrier_name = (select name_en from public.carriers where id = p_carrier),
    tracking_number = nullif(trim(p_tracking), ''), shipment_status = nullif(trim(p_shipment), ''),
    total = case when p_fee is null then o.total else o.total - o.shipping_total + p_fee end,
    shipping_total = coalesce(p_fee, o.shipping_total),
    shipping_pending = case when p_fee is null then o.shipping_pending else false end
  where o.id = p_order;
  if exists (select 1 from public.order_payments where order_id = p_order) then perform public.sync_order_payment(p_order); end if;
end $$;

create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null, p_actor text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_status in ('confirmed','processing','shipped','delivered')
     and exists (select 1 from public.orders where id = p_order and status is distinct from p_status and paid_total < deposit_required) then
    raise exception 'deposit_unpaid';
  end if;
  update public.orders set status = p_status where id = p_order;
  insert into public.order_status_history (order_id, status, note, created_by)
  values (p_order, p_status, nullif(trim(p_note), ''), p_actor);
end $$;

/* The first-order offer this customer can still use, or null. Accounts only; the account and the phone must have no earlier order. */
create or replace function public.first_order_offer(p_customer uuid, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb; c public.customers; k text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
begin
  if p_customer is null then return null; end if;
  select value into v from public.settings where key = 'first_order_offer';
  if not coalesce((v->>'enabled')::boolean, false) then return null; end if;
  select * into c from public.customers where id = p_customer;
  if not found then return null; end if;
  if exists (select 1 from public.orders o where o.status not in ('cancelled','refunded') and (
        o.customer_id = c.id
        or (c.phone_key is not null and right(regexp_replace(o.phone, '\D', '', 'g'), 10) = c.phone_key)
        or (length(k) = 10 and right(regexp_replace(o.phone, '\D', '', 'g'), 10) = k))) then
    return null;
  end if;
  return v;
end $$;

-- ---------- quote and order ----------
drop function if exists public.quote_cart(jsonb, text, uuid);
CREATE OR REPLACE FUNCTION public.quote_cart(p_items jsonb, p_coupon text DEFAULT NULL::text, p_governorate uuid DEFAULT NULL::uuid, p_customer uuid DEFAULT NULL::uuid, p_carrier uuid DEFAULT NULL::uuid, p_phone text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  it jsonb; lines jsonb := '[]'::jsonb;
  v_type text; v_id uuid; v_variant uuid; v_qty int;
  pr public.products; va public.product_variants; bu public.bundles;
  v_unit numeric; v_name text; v_label text; v_img text; v_avail int; v_ok boolean; v_err text;
  v_subtotal numeric := 0; v_discount numeric := 0; v_shipping numeric := 0; v_pending boolean := false;
  c public.coupons; v_coupon_msg text := null; v_coupon_ok boolean := false;
  g public.governorates; v_free numeric;
  v_offer jsonb; v_offer_kind text; v_offer_amount numeric := 0; v_options jsonb := '[]'::jsonb; v_pick jsonb;
  v_dep jsonb; v_total numeric; v_deposit numeric := 0; v_pct numeric;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('lines', '[]'::jsonb, 'subtotal', 0, 'discount', 0, 'shipping', 0,
                              'shipping_pending', false, 'total', 0, 'coupon_valid', false, 'coupon_message', null);
  end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'Too many cart lines'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_type := coalesce(it->>'type', 'product');
    v_id := nullif(it->>'id', '')::uuid;
    v_variant := nullif(it->>'variant_id', '')::uuid;
    v_qty := greatest(1, least(coalesce((it->>'qty')::int, 1), 999));
    v_ok := true; v_err := null; v_label := null; v_img := null; v_avail := null;

    if v_type = 'bundle' then
      select * into bu from public.bundles where id = v_id and is_published;
      if not found then
        lines := lines || jsonb_build_object('type','bundle','id',v_id,'qty',v_qty,'ok',false,'error','unavailable');
        continue;
      end if;
      v_unit := public.bundle_price(bu.id);
      v_name := coalesce(bu.name_en, bu.name_ar);
      v_img := bu.image_url;
      if not public.bundle_in_stock(bu.id) then v_ok := false; v_err := 'out_of_stock'; end if;
      lines := lines || jsonb_build_object('type','bundle','id',bu.id,'variant_id',null,'qty',v_qty,
        'name_en',bu.name_en,'name_ar',bu.name_ar,'slug',bu.slug,'image_url',v_img,
        'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'ok',v_ok,'error',v_err);
      if v_ok then v_subtotal := v_subtotal + round(v_unit*v_qty,2); end if;
      continue;
    end if;

    select * into pr from public.products where id = v_id and is_published;
    if not found then
      lines := lines || jsonb_build_object('type','product','id',v_id,'variant_id',v_variant,'qty',v_qty,'ok',false,'error','unavailable');
      continue;
    end if;

    if exists (select 1 from public.product_variants where product_id = pr.id and is_active) then
      select * into va from public.product_variants where id = v_variant and product_id = pr.id and is_active;
      if not found then
        lines := lines || jsonb_build_object('type','product','id',pr.id,'variant_id',v_variant,'qty',v_qty,
          'name_en',pr.name_en,'name_ar',pr.name_ar,'slug',pr.slug,'ok',false,'error','choose_variant');
        continue;
      end if;
      v_unit := public.campaign_price(pr.id, va.price);
      select string_agg(value, ' / ' order by key) into v_label from jsonb_each_text(va.options);
      v_img := coalesce(va.image_url, (select url from public.product_images where product_id = pr.id order by sort_order limit 1));
      if va.stock_qty is not null and not pr.allow_backorder then
        v_avail := va.stock_qty;
        if va.stock_qty < v_qty then v_ok := false; v_err := case when va.stock_qty <= 0 then 'out_of_stock' else 'insufficient_stock' end; end if;
      end if;
    else
      v_variant := null;
      v_unit := public.campaign_price(pr.id, pr.price);
      v_img := (select url from public.product_images where product_id = pr.id order by sort_order limit 1);
      if pr.track_inventory and not pr.allow_backorder then
        v_avail := pr.stock_qty;
        if pr.stock_qty < v_qty then v_ok := false; v_err := case when pr.stock_qty <= 0 then 'out_of_stock' else 'insufficient_stock' end; end if;
      end if;
    end if;

    lines := lines || jsonb_build_object('type','product','id',pr.id,'variant_id',v_variant,'qty',v_qty,
      'name_en',pr.name_en,'name_ar',pr.name_ar,'slug',pr.slug,'variant_label',v_label,'sku',coalesce(va.sku, pr.sku),
      'image_url',v_img,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'available',v_avail,'ok',v_ok,'error',v_err);
    if v_ok then v_subtotal := v_subtotal + round(v_unit*v_qty,2); end if;
    va := null;
  end loop;

  -- coupon
  if nullif(trim(p_coupon), '') is not null then
    select * into c from public.coupons where lower(code) = lower(trim(p_coupon));
    if not found or not c.is_active then v_coupon_msg := 'invalid';
    elsif c.starts_at is not null and c.starts_at > now() then v_coupon_msg := 'not_started';
    elsif c.ends_at is not null and c.ends_at <= now() then v_coupon_msg := 'expired';
    elsif c.max_uses is not null and c.used_count >= c.max_uses then v_coupon_msg := 'exhausted';
    elsif v_subtotal < c.min_subtotal then v_coupon_msg := 'min_subtotal:' || c.min_subtotal;
    else
      v_coupon_ok := true;
      v_discount := case when c.discount_type = 'percent'
                         then round(v_subtotal * least(c.value,100) / 100, 2)
                         else least(c.value, v_subtotal) end;
    end if;
  end if;

  -- first-order offer (never stacks with a coupon on the price: the bigger discount wins)
  v_offer := public.first_order_offer(p_customer, p_phone);
  if v_offer->>'kind' = 'percent' then
    v_offer_amount := round(v_subtotal * least(greatest((v_offer->>'percent')::numeric, 0), 100) / 100, 2);
    if v_offer_amount > v_discount then
      if v_coupon_ok then v_coupon_ok := false; v_coupon_msg := 'offer_better'; end if;
      v_discount := v_offer_amount; v_offer_kind := 'percent';
    else v_offer_amount := 0;
    end if;
  elsif v_offer->>'kind' = 'free_shipping' then v_offer_kind := 'free_shipping';
  end if;

  -- shipping: the companies that deliver there; without any, the governorate's own fee
  if p_governorate is not null then
    select * into g from public.governorates where id = p_governorate and is_active;
    if found then
      select coalesce(jsonb_agg(jsonb_build_object('id', c2.id, 'name_en', c2.name_en, 'name_ar', c2.name_ar, 'logo_url', c2.logo_url,
               'fee', r.fee, 'delivery_time', coalesce(r.delivery_time_en, c2.delivery_time_en)) order by r.fee nulls last, c2.sort_order), '[]'::jsonb)
        into v_options from public.carriers c2 join public.carrier_rates r on r.carrier_id = c2.id
        where c2.is_active and r.governorate_id = g.id;
      select x into v_pick from jsonb_array_elements(v_options) x where (x->>'id')::uuid = p_carrier;
      if v_pick is null and jsonb_array_length(v_options) > 0 then v_pick := v_options->0; end if;
      select nullif(value->>'free_shipping_threshold','')::numeric into v_free from public.settings where key = 'shipping';
      if v_free is not null and (v_subtotal - v_discount) >= v_free then v_shipping := 0;
      elsif v_offer_kind = 'free_shipping' then v_shipping := 0;
      elsif v_pick is not null then
        if v_pick->>'fee' is null then v_pending := true; else v_shipping := (v_pick->>'fee')::numeric; end if;
      elsif g.shipping_fee is null then v_pending := true; v_shipping := 0;
      else v_shipping := g.shipping_fee; end if;
    end if;
  end if;

  v_total := greatest(v_subtotal - v_discount, 0) + v_shipping;
  select value into v_dep from public.settings where key = 'deposit';
  if coalesce((v_dep->>'enabled')::boolean, false) then
    v_pct := least(greatest(coalesce((v_dep->>'percent')::numeric, 20), 1), 100);
    v_deposit := least(v_total, ceil((case when coalesce((v_dep->>'include_shipping')::boolean, true) then v_total else v_total - v_shipping end) * v_pct / 100));
  end if;

  return jsonb_build_object(
    'offer', v_offer_kind, 'offer_amount', v_offer_amount, 'carriers', v_options, 'carrier', v_pick,
    'deposit', v_deposit, 'deposit_percent', coalesce(v_pct, 0),
    'lines', lines, 'subtotal', v_subtotal, 'discount', v_discount,
    'shipping', v_shipping, 'shipping_pending', v_pending,
    'total', v_total,
    'coupon_valid', v_coupon_ok, 'coupon_message', v_coupon_msg);
end $function$
;

CREATE OR REPLACE FUNCTION public.place_order(p_payload jsonb, p_user_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q jsonb; l jsonb; cust jsonb := p_payload->'customer';
  v_method text := p_payload->>'payment_method';
  v_methods jsonb; g public.governorates; o public.orders;
  v_coupon text := nullif(trim(p_payload->>'coupon_code'), '');
  v_email_required boolean; v_customer uuid := nullif(p_payload->>'customer_id', '')::uuid;
begin
  -- customer validation
  if length(trim(coalesce(cust->>'name',''))) < 2 then raise exception 'invalid_name'; end if;
  if coalesce(cust->>'phone','') !~ '^\+?[0-9 ]{8,16}$' then raise exception 'invalid_phone'; end if;
  if length(trim(coalesce(cust->>'city',''))) < 2 then raise exception 'invalid_city'; end if;
  if length(trim(coalesce(cust->>'address',''))) < 5 then raise exception 'invalid_address'; end if;
  select coalesce((value->>'email_required')::boolean, false) into v_email_required from public.settings where key = 'checkout';
  if coalesce(v_email_required,false) and coalesce(cust->>'email','') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email';
  end if;

  select * into g from public.governorates where id = nullif(cust->>'governorate_id','')::uuid and is_active;
  if not found then raise exception 'invalid_governorate'; end if;

  -- payment method must be enabled by the store
  select value into v_methods from public.settings where key = 'payment_methods';
  if v_methods is null or not exists (
       select 1 from jsonb_array_elements(v_methods) m
       where m->>'id' = v_method and coalesce((m->>'enabled')::boolean,false)) then
    raise exception 'invalid_payment_method';
  end if;

  -- two orders at once from the same person cannot both be their "first"
  if v_customer is not null then
    perform pg_advisory_xact_lock(hashtext('first-order:' || v_customer::text));
    perform pg_advisory_xact_lock(hashtext('first-order-phone:' || right(regexp_replace(cust->>'phone', '\D', '', 'g'), 10)));
  end if;
  q := public.quote_cart(p_payload->'items', v_coupon, g.id, v_customer, nullif(p_payload->>'carrier_id', '')::uuid, cust->>'phone');
  if jsonb_array_length(q->'lines') = 0 then raise exception 'empty_cart'; end if;
  if exists (select 1 from jsonb_array_elements(q->'lines') x where not (x->>'ok')::boolean) then
    raise exception 'cart_changed';
  end if;
  -- the customer agreed to a total: if it moved (offer used, price or fee changed) they see the new one first
  if p_payload ? 'expected_total' and (p_payload->>'expected_total')::numeric <> (q->>'total')::numeric then raise exception 'cart_changed'; end if;
  if v_coupon is not null and not (q->>'coupon_valid')::boolean and q->>'coupon_message' is distinct from 'offer_better' then raise exception 'invalid_coupon'; end if;

  insert into public.orders (user_id, payment_method, customer_name, phone, email, governorate_id, governorate_name,
                             city, address, notes, coupon_code, subtotal, discount_total, shipping_total,
                             shipping_pending, total, customer_id, offer_kind, carrier_id, carrier_name, deposit_required)
  values (p_user_id, v_method, trim(cust->>'name'), trim(cust->>'phone'), nullif(trim(cust->>'email'),''),
          g.id, g.name_ar, trim(cust->>'city'), trim(cust->>'address'), nullif(trim(cust->>'notes'),''),
          case when (q->>'coupon_valid')::boolean then upper(v_coupon) end,
          (q->>'subtotal')::numeric, (q->>'discount')::numeric, (q->>'shipping')::numeric,
          (q->>'shipping_pending')::boolean, (q->>'total')::numeric,
          v_customer, q->>'offer', (q->'carrier'->>'id')::uuid, q->'carrier'->>'name_en',
          case when v_method = 'paymob' then (q->>'total')::numeric else (q->>'deposit')::numeric end)
  returning * into o;

  for l in select * from jsonb_array_elements(q->'lines') loop
    insert into public.order_items (order_id, product_id, variant_id, bundle_id, name, variant_label, sku,
                                    image_url, unit_price, quantity, line_total)
    values (o.id,
            case when l->>'type' = 'product' then (l->>'id')::uuid end,
            nullif(l->>'variant_id','')::uuid,
            case when l->>'type' = 'bundle' then (l->>'id')::uuid end,
            coalesce(l->>'name_en', l->>'name_ar'), l->>'variant_label', l->>'sku', l->>'image_url',
            (l->>'unit_price')::numeric, (l->>'qty')::int, (l->>'line_total')::numeric);

    if l->>'type' = 'product' then
      update public.products set sales_count = sales_count + (l->>'qty')::int where id = (l->>'id')::uuid;
      if nullif(l->>'variant_id','') is not null then
        update public.product_variants v set stock_qty = v.stock_qty - (l->>'qty')::int
        where v.id = (l->>'variant_id')::uuid and v.stock_qty is not null;
      else
        update public.products set stock_qty = stock_qty - (l->>'qty')::int
        where id = (l->>'id')::uuid and track_inventory;
      end if;
    else
      -- bundle: reserve stock of each included item
      update public.products p set stock_qty = p.stock_qty - i.quantity * (l->>'qty')::int,
                                   sales_count = p.sales_count + i.quantity * (l->>'qty')::int
      from public.bundle_items i
      where i.bundle_id = (l->>'id')::uuid and i.product_id = p.id and i.variant_id is null and p.track_inventory;
      update public.product_variants v set stock_qty = v.stock_qty - i.quantity * (l->>'qty')::int
      from public.bundle_items i
      where i.bundle_id = (l->>'id')::uuid and v.id = i.variant_id and v.stock_qty is not null;
    end if;
  end loop;

  -- a product bought both on its own and inside a bundle could pass the per-line
  -- checks yet oversell in total: re-check after reserving (rolls back the whole order)
  if exists (
       with touched as (
         select oi.product_id as pid, oi.variant_id as vid from public.order_items oi
         where oi.order_id = o.id and oi.product_id is not null
         union
         select bi.product_id, bi.variant_id from public.order_items oi
         join public.bundle_items bi on bi.bundle_id = oi.bundle_id where oi.order_id = o.id)
       select 1 from touched t join public.products p on p.id = t.pid
       left join public.product_variants v on v.id = t.vid
       where not p.allow_backorder
         and ((t.vid is null and p.track_inventory and p.stock_qty < 0)
              or (t.vid is not null and v.stock_qty is not null and v.stock_qty < 0))) then
    raise exception 'cart_changed';
  end if;

  if o.coupon_code is not null then
    update public.coupons set used_count = used_count + 1 where lower(code) = lower(o.coupon_code);
  end if;

  insert into public.order_status_history (order_id, status, note, created_by)
  values (o.id, 'pending', 'Order placed', p_user_id);

  return jsonb_build_object('id', o.id, 'order_number', o.order_number, 'access_token', o.access_token);
end $function$
;
