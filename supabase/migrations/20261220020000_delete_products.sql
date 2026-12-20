-- Admin бүтээгдэхүүн устгах эрх.
-- Supabase Dashboard > SQL Editor дээр бүтнээр нь нэг удаа ажиллуулна.
-- Өмнөх захиалгууд нэр, үнээ өөртөө хадгалдаг тул хэвээр үлдэнэ.

begin;

grant delete on public.products to authenticated;

create policy "admin deletes products" on public.products
  for delete to authenticated
  using ((select public.is_admin()));

commit;
