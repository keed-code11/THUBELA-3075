begin;
create table if not exists public.store_orders (
  id uuid primary key default gen_random_uuid(),
  buyer uuid not null references auth.users(id),
  mode text not null check (mode = 'test'),
  product_id integer not null references public.store_catalogue_overrides(product_id),
  product_name text not null,
  size text not null,
  subtotal integer not null check (subtotal > 0),
  delivery_fee integer not null check (delivery_fee in (5000,10000)),
  total integer generated always as (subtotal + delivery_fee) stored,
  delivery jsonb not null,
  status text not null default 'pending' check (status in ('pending','paid')),
  created_at timestamptz not null default now(),
  checkout_url text,
  paid_at timestamptz
);
create unique index if not exists store_orders_one_pending on public.store_orders(buyer) where status='pending';
create index if not exists store_orders_variant on public.store_orders(product_id,size);
alter table public.store_orders enable row level security;
revoke all on public.store_orders from public, anon, authenticated;
grant select, insert, update on public.store_orders to service_role;

create or replace function public.store_reserve_test_order(p_buyer uuid,p_product integer,p_size text,p_delivery jsonb,p_fee integer,p_expected_subtotal integer,p_expected_fee integer)
returns public.store_orders language plpgsql security invoker set search_path='' as $$
declare item public.store_catalogue_overrides; result public.store_orders; n integer; used integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(481769,p_product);
  select * into item from public.store_catalogue_overrides where product_id=p_product;
  if not found then raise exception 'Unconfirmed product' using errcode='P0002'; end if;
  if p_expected_subtotal is distinct from item.price_cents or p_expected_fee is distinct from p_fee then
    raise exception 'Price or delivery charge changed' using errcode='P0003';
  end if;
  select (value->>'stock')::integer into n
    from pg_catalog.jsonb_array_elements(item.variants) where value->>'size'=p_size;
  select count(*) into used from public.store_orders where product_id=p_product and size=p_size;
  if n is null or n <= used then raise exception 'Out of stock' using errcode='P0002'; end if;
  insert into public.store_orders(buyer,mode,product_id,product_name,size,subtotal,delivery_fee,delivery)
    values(p_buyer,'test',p_product,item.name,p_size,item.price_cents,p_fee,p_delivery) returning * into result;
  return result;
end;
$$;
revoke all on function public.store_reserve_test_order(uuid,integer,text,jsonb,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.store_reserve_test_order(uuid,integer,text,jsonb,integer,integer,integer) to service_role;
notify pgrst, 'reload schema';
commit;
