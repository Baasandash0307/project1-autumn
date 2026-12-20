-- Захиалгад хүргэлтийн утас, хаяг, байршил нэмнэ.
-- Supabase Dashboard > SQL Editor дээр бүтнээр нь нэг удаа ажиллуулна.

begin;

-- Өмнөх захиалгад хаяг байхгүй тул хоосон байж болно. Шинэ захиалгад
-- place_order функц заавал шаардана.
alter table public.orders
  add column phone text check (phone ~ '^[0-9]{8}$'),
  add column address text check (length(address) between 5 and 300),
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add constraint orders_location_complete
    check ((latitude is null) = (longitude is null));

drop function public.place_order(jsonb, text, integer);

-- items: [{"product_id": 1, "quantity": 2}]
-- Үнийг сан дээрээс авна. expected_total нь хэрэглэгчийн харсан дүн бөгөөд
-- үнэ өөрчлөгдсөн бол захиалга үүсгэхгүй.
create function public.place_order(
  items jsonb,
  payment_method text,
  expected_total integer,
  delivery_phone text,
  delivery_address text,
  delivery_latitude double precision default null,
  delivery_longitude double precision default null
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  buyer uuid := auth.uid();
  new_order_id bigint;
  requested integer;
  available integer;
  order_total bigint;
begin
  if buyer is null then
    raise exception 'not_authenticated';
  end if;

  if items is null or jsonb_typeof(items) <> 'array'
    or jsonb_array_length(items) not between 1 and 100 then
    raise exception 'invalid_items';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(items) as i(product_id bigint, quantity integer)
    where i.product_id is null or i.quantity is null
      or i.quantity not between 1 and 50
  ) then
    raise exception 'invalid_items';
  end if;

  if delivery_phone is null or delivery_phone !~ '^[0-9]{8}$' then
    raise exception 'invalid_phone';
  end if;

  if delivery_address is null
    or length(trim(delivery_address)) not between 5 and 300 then
    raise exception 'invalid_address';
  end if;

  select count(distinct i.product_id), count(distinct p.id),
    coalesce(sum(p.price::bigint * i.quantity), 0)
  into requested, available, order_total
  from jsonb_to_recordset(items) as i(product_id bigint, quantity integer)
  left join public.products p on p.id = i.product_id and p.is_active;

  if requested <> available then
    raise exception 'product_unavailable';
  end if;

  if order_total is distinct from expected_total then
    raise exception 'price_changed';
  end if;

  insert into public.orders (
    user_id, payment_method, total, phone, address, latitude, longitude
  )
  values (
    buyer, place_order.payment_method, order_total, delivery_phone,
    trim(delivery_address), delivery_latitude, delivery_longitude
  )
  returning id into new_order_id;

  insert into public.order_items (order_id, product_id, name, price, quantity)
  select new_order_id, p.id, p.name, p.price, sum(i.quantity)
  from jsonb_to_recordset(items) as i(product_id bigint, quantity integer)
  join public.products p on p.id = i.product_id
  group by p.id, p.name, p.price;

  return new_order_id;
end;
$$;

revoke execute on function public.place_order(
  jsonb, text, integer, text, text, double precision, double precision
) from public, anon;
grant execute on function public.place_order(
  jsonb, text, integer, text, text, double precision, double precision
) to authenticated;

-- API шинэ функц, багануудыг шууд таньна.
notify pgrst, 'reload schema';

commit;
