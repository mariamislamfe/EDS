-- One stored answer per photo: does it sit on a clean white/transparent background?
-- Filled by `npm run images:backgrounds` and automatically when the admin saves a photo.
create table if not exists public.image_backgrounds (
  url        text primary key,
  clean      boolean not null,
  checked_at timestamptz not null default now()
);
