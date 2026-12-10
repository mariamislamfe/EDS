-- One order per checkout attempt: the checkout form sends a random key with the order;
-- a second request with the same key (double click, retry, two tabs) gets the first order back.
alter table public.orders add column if not exists idempotency_key text;
create unique index if not exists orders_idempotency_key_idx on public.orders (idempotency_key) where idempotency_key is not null;
