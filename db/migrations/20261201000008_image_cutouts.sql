-- Category-card showcase photos with the white background removed, made once and
-- served from /cutouts/<key>.webp (no trip to the original image host).
create table if not exists public.image_cutouts (
  key        text primary key,
  source_url text not null unique,
  data       bytea not null,
  width      int not null,
  height     int not null,
  created_at timestamptz not null default now()
);
