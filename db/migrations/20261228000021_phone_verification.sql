-- Mobile number confirmed by a WhatsApp code. One account per number is already enforced:
-- customers.phone_key (the 10 digits after +20) is unique, so 010..., +2010... and 0020 10... are the same account.
alter table public.customers add column if not exists phone_verified_at timestamptz;

create table if not exists public.phone_codes (
  id uuid primary key default gen_random_uuid(),
  phone_key text not null,
  code_hash text not null,             -- never the code itself
  attempts int not null default 0,
  ip text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists phone_codes_phone_idx on public.phone_codes (phone_key, created_at desc);
create index if not exists phone_codes_ip_idx on public.phone_codes (ip, created_at desc);
