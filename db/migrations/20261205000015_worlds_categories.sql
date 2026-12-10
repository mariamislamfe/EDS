-- Dentists / Setup your clinic category strips, product feedback, clinics we equipped.

-- which strip a top-level category appears in (Admin → Categories)
alter table public.categories add column if not exists show_for_dentists boolean not null default true;
alter table public.categories add column if not exists in_clinic_setup boolean not null default false;
update public.categories set in_clinic_setup = true where slug in ('equipment', 'handpieces', 'radiology');

-- customer feedback can belong to a product (shown on its page) and/or the homepage wall
alter table public.testimonials add column if not exists product_id uuid references public.products(id) on delete set null;
alter table public.testimonials add column if not exists show_on_home boolean not null default true;
create index if not exists testimonials_product_idx on public.testimonials (product_id) where product_id is not null;

-- photos of clinics EDS has equipped (Setup your clinic page)
create table if not exists public.clinic_projects (
  id          uuid primary key default gen_random_uuid(),
  title_en    text not null,
  title_ar    text,
  location    text,
  text_en     text,
  text_ar     text,
  image_url   text not null,
  sort_order  int not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now()
);
