# project1-autumn

Expo SDK 57 app with file-based routing.

```bash
npm install
npx expo start
```

App code lives in `src`. Screens and layouts go in `src/app`.

## Supabase тохируулах

1. [supabase.com](https://supabase.com) дээр төсөл үүсгэнэ.
2. **SQL Editor** дээр `supabase/migrations/` доторх файлуудыг нэрийн дарааллаар
   нь бүтнээр хуулж, тус бүрийг нэг удаа ажиллуулна.
3. `.env.example` файлыг `.env.local` нэрээр хуулж, **Project URL** болон
   **publishable key**-г бичнэ. Secret key-г апп-д хэзээ ч бүү ашигла.
4. Metro-г дахин асаана: `npx expo start --clear`.

Тохируулаагүй үед цэс жишээ өгөгдөлтэй, харин нэвтрэх, захиалах боломжгүй.

## Admin

Апп дээр бүртгүүлсний дараа SQL Editor дээр өөртөө эрх өгнө:

```sql
update public.profiles set role = 'admin' where email = 'таны@имэйл';
```

Гараад дахин нэвтэрвэл dashboard шууд нээгдэнэ. Admin эрхтэй бүртгэл зөвхөн
dashboard харна, захиалга өгөх бол тусдаа хэрэглэгчийн бүртгэл ашиглана. Хөтчөөр
бол `npx expo start --web` ажиллуулж `/admin` хаягийг нээнэ.

Хэрэглэгчийн эрхийг өгөгдлийн сангийн RLS шалгадаг. Дэлгэцийн шалгалт нь зөвхөн
харагдах байдалд зориулагдсан.
