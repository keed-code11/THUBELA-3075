begin;
alter table public.store_catalogue_overrides add column if not exists checkout_confirmed boolean not null default false;

create or replace function public.store_confirm_product(p_product_id integer, p_name text, p_price_cents integer, p_variants jsonb, p_actor uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare old_values jsonb;
begin
  if not exists (select 1 from public.store_admins where user_id = p_actor) then
    raise exception 'Invalid store admin';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(481769, p_product_id);
  select to_jsonb(c) into old_values from public.store_catalogue_overrides c where product_id = p_product_id;
  insert into public.store_catalogue_overrides (product_id,name,price_cents,variants,checkout_confirmed)
    values (p_product_id,p_name,p_price_cents,p_variants,true)
    on conflict (product_id) do update set name=excluded.name, price_cents=excluded.price_cents, variants=excluded.variants, updated_at=now(), checkout_confirmed=true;
  insert into public.store_audit(actor,product_id,previous_values,new_values)
    values(p_actor,p_product_id,old_values,jsonb_build_object('name',p_name,'price_cents',p_price_cents,'variants',p_variants,'checkout_confirmed',true));
end;
$$;
revoke all on function public.store_confirm_product(integer,text,integer,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.store_confirm_product(integer,text,integer,jsonb,uuid) to service_role;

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
