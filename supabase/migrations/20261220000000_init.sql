-- Foodie: бүтээгдэхүүн, захиалга, admin эрх.
-- Supabase Dashboard > SQL Editor дээр бүтнээр нь нэг удаа ажиллуулна.

begin;

-- ---------------------------------------------------------------- Хүснэгтүүд

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table public.products (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 80),
  category text not null check (length(trim(category)) between 1 and 40),
  price integer not null check (price between 0 and 10000000),
  description text not null default '',
  prep_minutes integer not null default 15 check (prep_minutes between 1 and 240),
  rating numeric(2, 1) check (rating between 0 and 5),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  status text not null default 'new'
    check (status in ('new', 'preparing', 'delivering', 'done', 'cancelled')),
  payment_method text not null
    check (payment_method in ('qpay', 'socialpay', 'card', 'cash')),
  total integer not null check (total >= 0),
  created_at timestamptz not null default now()
);

-- Нэр, үнийг хуулж хадгална: дараа үнэ өөрчлөхөд хуучин захиалга хэвээр үлдэнэ.
create table public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  product_id bigint references public.products (id) on delete set null,
  name text not null,
  price integer not null,
  quantity integer not null check (quantity > 0)
);

create index orders_created_at_idx on public.orders (created_at desc);
create index orders_user_id_idx on public.orders (user_id);
create index order_items_order_id_idx on public.order_items (order_id);

-- ------------------------------------------------- Бүртгүүлэхэд профайл үүсгэх

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(split_part(new.email, '@', 1), ''), 'Foodie')
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, email, name)
select id, coalesce(email, ''), coalesce(nullif(split_part(email, '@', 1), ''), 'Foodie')
from auth.users;

-- ----------------------------------------------------------------------- Эрх

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Зөвхөн хэрэгтэй эрхийг нээнэ. role болон захиалгын дүнг апп-аас өөрчлөх
-- боломжгүй, захиалга зөвхөн place_order функцээр үүснэ.
revoke all on public.profiles, public.products, public.orders, public.order_items
  from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;

create policy "read own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "read products" on public.products
  for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "admin inserts products" on public.products
  for insert to authenticated
  with check ((select public.is_admin()));
create policy "admin updates products" on public.products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "read own orders" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin updates orders" on public.orders
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "read own order items" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.user_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

-- ------------------------------------------------------------ Захиалга үүсгэх

-- items: [{"product_id": 1, "quantity": 2}]
-- Үнийг сан дээрээс авна. expected_total нь хэрэглэгчийн харсан дүн бөгөөд
-- үнэ өөрчлөгдсөн бол захиалга үүсгэхгүй.
create function public.place_order(
  items jsonb,
  payment_method text,
  expected_total integer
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

  insert into public.orders (user_id, payment_method, total)
  values (buyer, place_order.payment_method, order_total)
  returning id into new_order_id;

  insert into public.order_items (order_id, product_id, name, price, quantity)
  select new_order_id, p.id, p.name, p.price, sum(i.quantity)
  from jsonb_to_recordset(items) as i(product_id bigint, quantity integer)
  join public.products p on p.id = i.product_id
  group by p.id, p.name, p.price;

  return new_order_id;
end;
$$;

revoke execute on function public.place_order(jsonb, text, integer) from public, anon;
grant execute on function public.place_order(jsonb, text, integer) to authenticated;

-- --------------------------------------------------------------- Admin тойм

-- Өдрийг Улаанбаатарын цагаар тооцно. Цуцалсан захиалга орлогод орохгүй.
create function public.admin_stats() returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
begin
  if not public.is_admin() then
    raise exception 'not_admin';
  end if;

  return (
    with recent as (
      select o.id, o.total, o.status,
        (o.created_at at time zone 'Asia/Ulaanbaatar')::date as day
      from public.orders o
      where o.created_at >= (today - 6)::timestamp at time zone 'Asia/Ulaanbaatar'
    ),
    days as (
      select (today - n) as day,
        coalesce(sum(r.total) filter (where r.status <> 'cancelled'), 0) as revenue,
        count(r.id) filter (where r.status <> 'cancelled') as orders
      from generate_series(0, 6) as n
      left join recent r on r.day = today - n
      group by n
    ),
    top as (
      select i.name, sum(i.quantity) as quantity
      from public.order_items i
      join recent r on r.id = i.order_id and r.status <> 'cancelled'
      group by i.name
      order by 2 desc, 1
      limit 5
    )
    select jsonb_build_object(
      'open_orders', (
        select count(*) from public.orders
        where status in ('new', 'preparing', 'delivering')
      ),
      'days', (
        select jsonb_agg(
          jsonb_build_object('day', day, 'revenue', revenue, 'orders', orders)
          order by day
        ) from days
      ),
      'top_products', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object('name', name, 'quantity', quantity)
            order by quantity desc, name
          ), '[]'::jsonb
        ) from top
      )
    )
  );
end;
$$;

revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- --------------------------------------------------------- Бүтээгдэхүүний зураг

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images', 'product-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "admin uploads product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));

-- ------------------------------------------------------------ Эхний өгөгдөл

insert into public.products (name, category, price, rating, prep_minutes, description)
values
  ('Classic Burger', 'Classic', 15900, 4.9, 15,
    'Шүүслэг үхрийн мах, шинэ ногоо, бяслаг болон тусгай соустай бургер.'),
  ('Double Cheese', 'Cheese', 19900, 4.8, 20,
    'Давхар мах, хайлсан бяслагтай амтлаг бургер.'),
  ('Spicy Burger', 'Spicy', 17900, 4.7, 15,
    'Халуун ногоотой соус, шаржигнуур ногоотой бургер.'),
  ('Cheese Special', 'Cheese', 21900, 4.9, 20,
    'Бяслагт дуртай хүмүүст зориулсан тусгай бургер.');

commit;
