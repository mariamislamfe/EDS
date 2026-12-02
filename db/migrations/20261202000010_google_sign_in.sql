-- =====================================================================
-- Sign in with Google for customer accounts.
-- New accounts are made from a Google profile (no password, mobile number
-- filled at the first checkout); older mobile + password accounts keep working.
-- =====================================================================
alter table public.customers add column if not exists google_sub text unique;
alter table public.customers add column if not exists avatar_url text;
alter table public.customers alter column phone drop not null;
alter table public.customers alter column phone_key drop not null;
alter table public.customers alter column password_hash drop not null;
create index if not exists customers_email_idx on public.customers (lower(email));
