-- Client revision round: admin-managed photo gallery on the home page.
-- It starts empty and stays hidden on the site until photos are added.
create table if not exists public.handover_photos (
  id          uuid primary key default gen_random_uuid(),
  image_url   text not null,
  caption_en  text,
  caption_ar  text,
  sort_order  int not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now()
);

-- the test review is hidden, not deleted (Admin → Customer feedback can still show or remove it)
update public.testimonials set is_visible = false where quote ~* '^\s*h{3,}\s*$';
