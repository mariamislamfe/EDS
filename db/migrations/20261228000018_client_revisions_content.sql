-- Client revision round: admin-managed photo gallery (home) and dentist reviews (Setup your clinic).
-- Both start empty; their sections stay hidden on the site until photos are added.
create table if not exists public.handover_photos (
  id          uuid primary key default gen_random_uuid(),
  image_url   text not null,
  caption_en  text,
  caption_ar  text,
  sort_order  int not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.clinic_reviews (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  place       text,                                  -- city / clinic
  quote       text not null,
  image_url   text,
  image_url_2 text,
  image_url_3 text,
  sort_order  int not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now()
);

-- the test review is hidden, not deleted (Admin → Customer feedback can still show or remove it)
update public.testimonials set is_visible = false where quote ~* '^\s*h{3,}\s*$';
