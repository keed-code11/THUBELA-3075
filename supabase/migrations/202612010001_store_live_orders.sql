begin;
alter table public.store_orders drop constraint if exists store_orders_mode_check;
alter table public.store_orders add constraint store_orders_mode_check check (mode in ('test','live'));
alter table public.store_orders drop constraint if exists store_orders_status_check;
alter table public.store_orders add constraint store_orders_status_check check (status in ('pending','paid','expired','payment_review','delivered'));
alter table public.store_orders add column if not exists expires_at timestamptz;
alter table public.store_orders add column if not exists buyer_email text;
alter table public.store_orders add column if not exists delivered_at timestamptz;
drop index if exists public.store_orders_one_pending;
create unique index if not exists store_orders_one_pending_per_mode on public.store_orders(buyer,mode) where status='pending';

create or replace function public.store_reserve_live_order(p_buyer uuid,p_email text,p_product integer,p_size text,p_delivery jsonb,p_fee integer,p_expected_subtotal integer,p_expected_fee integer)
returns public.store_orders language plpgsql security invoker set search_path='' as $$
declare item public.store_catalogue_overrides; result public.store_orders; n integer; held integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(481770,pg_catalog.hashtext(p_buyer::text));
  perform pg_catalog.pg_advisory_xact_lock(481769,p_product);
  update public.store_orders set status='expired' where buyer=p_buyer and mode='live' and status='pending' and expires_at<=now();
  select * into item from public.store_catalogue_overrides where product_id=p_product;
  if not found or not item.checkout_confirmed then raise exception 'Unconfirmed product' using errcode='P0002'; end if;
  if p_expected_subtotal is distinct from item.price_cents or p_expected_fee is distinct from p_fee then raise exception 'Total changed' using errcode='P0003'; end if;
  select (value->>'stock')::integer into n from pg_catalog.jsonb_array_elements(item.variants) where value->>'size'=p_size;
  select count(*) into held from public.store_orders where mode='live' and product_id=p_product and size=p_size and status='pending' and expires_at>now();
  if n is null or n<=held then raise exception 'Out of stock' using errcode='P0002'; end if;
  insert into public.store_orders(buyer,buyer_email,mode,product_id,product_name,size,subtotal,delivery_fee,delivery,expires_at)
    values(p_buyer,p_email,'live',p_product,item.name,p_size,item.price_cents,p_fee,p_delivery,now()+interval '30 minutes') returning * into result;
  return result;
end;
$$;

create or replace function public.store_confirm_live_payment(p_id uuid,p_paid_at timestamptz)
returns text language plpgsql security invoker set search_path='' as $$
declare ord public.store_orders; item public.store_catalogue_overrides; ix integer; stock integer; held integer; outcome text;
begin
  select * into ord from public.store_orders where id=p_id and mode='live';
  if not found then return null; end if;
  perform pg_catalog.pg_advisory_xact_lock(481769,ord.product_id);
  select * into ord from public.store_orders where id=p_id and mode='live' for update;
  if not found then return null; end if;
  if ord.status not in ('pending','expired') then return ord.status; end if;
  select * into item from public.store_catalogue_overrides where product_id=ord.product_id;
  select (ordinality-1)::integer,(value->>'stock')::integer into ix,stock from pg_catalog.jsonb_array_elements(item.variants) with ordinality where value->>'size'=ord.size;
  select count(*) into held from public.store_orders where mode='live' and product_id=ord.product_id and size=ord.size and id<>ord.id and status='pending' and expires_at>now();
  if stock is not null and stock>held then
    update public.store_catalogue_overrides set variants=pg_catalog.jsonb_set(variants,array[ix::text,'stock'],pg_catalog.to_jsonb(stock-1)),updated_at=now() where product_id=ord.product_id;
    outcome:='paid';
  else
    outcome:='payment_review';
  end if;
  update public.store_orders set status=outcome,paid_at=p_paid_at where id=p_id;
  return outcome;
end;
$$;

revoke all on function public.store_reserve_live_order(uuid,text,integer,text,jsonb,integer,integer,integer),public.store_confirm_live_payment(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.store_reserve_live_order(uuid,text,integer,text,jsonb,integer,integer,integer),public.store_confirm_live_payment(uuid,timestamptz) to service_role;
create or replace function public.store_reserve_test_order(p_buyer uuid,p_product integer,p_size text,p_delivery jsonb,p_fee integer,p_expected_subtotal integer,p_expected_fee integer)
returns public.store_orders language plpgsql security invoker set search_path='' as $$
declare item public.store_catalogue_overrides; result public.store_orders; n integer; used integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(481769,p_product);
  select * into item from public.store_catalogue_overrides where product_id=p_product;
  if not found or not item.checkout_confirmed then raise exception 'Unconfirmed product' using errcode='P0002'; end if;
  if p_expected_subtotal is distinct from item.price_cents or p_expected_fee is distinct from p_fee then
    raise exception 'Price or delivery charge changed' using errcode='P0003';
  end if;
  select (value->>'stock')::integer into n
    from pg_catalog.jsonb_array_elements(item.variants) where value->>'size'=p_size;
  select count(*) into used from public.store_orders where mode='test' and status in ('pending','paid') and product_id=p_product and size=p_size;
  if n is null or n <= used then raise exception 'Out of stock' using errcode='P0002'; end if;
  insert into public.store_orders(buyer,mode,product_id,product_name,size,subtotal,delivery_fee,delivery)
    values(p_buyer,'test',p_product,item.name,p_size,item.price_cents,p_fee,p_delivery) returning * into result;
  return result;
end;
$$;
revoke all on function public.store_reserve_test_order(uuid,integer,text,jsonb,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.store_reserve_test_order(uuid,integer,text,jsonb,integer,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
