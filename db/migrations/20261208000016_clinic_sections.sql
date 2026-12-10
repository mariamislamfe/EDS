-- Setup your clinic: its own six device sections (clinic equipment only), and feedback shown on that page.

-- the six sections, as top-level categories switched on for "Setup your clinic" only.
-- Products are added to them from Admin → Products (a product can sit in several categories).
insert into public.categories (slug, name_en, name_ar, sort_order, is_visible, show_for_dentists, in_clinic_setup)
values
  ('dental-units',        'Units',            'وحدات الأسنان',         101, true, false, true),
  ('autoclaves',          'Autoclaves',       'أجهزة التعقيم',          102, true, false, true),
  ('x-ray-machines',      'X-ray machines',   'أجهزة الأشعة',           103, true, false, true),
  ('loupes',              'Loupes',           'العدسات المكبرة',        104, true, false, true),
  ('ultrasonic',          'Ultrasonic',       'أجهزة الألتراسونيك',     105, true, false, true),
  ('apex-rotary',         'Apex and Rotary',  'أجهزة الأبكس والروتاري', 106, true, false, true)
on conflict (slug) do update set in_clinic_setup = true;

-- the page shows only these six now (the general store categories stay in the shop and on Dentists)
update public.categories set in_clinic_setup = false
 where slug in ('equipment', 'handpieces', 'radiology');

-- customer feedback can also show on the Setup your clinic page
alter table public.testimonials add column if not exists show_on_clinic boolean not null default false;
