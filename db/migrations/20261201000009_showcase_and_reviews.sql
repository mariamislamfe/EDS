-- Students / Dentists pages: sections the admin builds (a heading + the products picked for it).
create table if not exists public.showcase_sections (
  id           uuid primary key default gen_random_uuid(),
  world        text not null check (world in ('students', 'dentists')),
  title_en     text not null,
  title_ar     text,
  product_ids  uuid[] not null default '{}',
  sort_order   int not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now()
);
create index if not exists showcase_sections_world_idx on public.showcase_sections (world, sort_order);

-- Feedback a customer leaves on a product from a delivered order (one per product per order).
create table if not exists public.product_reviews (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  product_id   uuid not null references public.products(id) on delete cascade,
  rating       smallint not null check (rating between 1 and 5),
  body         text check (char_length(body) <= 600),
  author_name  text not null check (char_length(author_name) <= 60),
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (order_id, product_id)
);
create index if not exists product_reviews_product_idx on public.product_reviews (product_id, created_at desc) where is_published;
