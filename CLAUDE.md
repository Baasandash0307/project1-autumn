@AGENTS.md

# Foodie

Бургер захиалгын апп, admin dashboard-той. Expo SDK 57, Expo Router, TypeScript,
Supabase. Хэрэглэгчтэй монголоор харилцана. Тохируулах заавар: `README.md`.

## Бүтэц

- `src/app/`: зөвхөн route. Дэлгэцийн код `components/`-д байна.
  - `index`, `login`, `payment`, `profile`, `orders`: хэрэглэгчийн хэсэг
  - `admin/_layout.tsx`: admin эрх шалгах, цэс. `index`, `orders`, `products`
- `components/admin/`: `dashboard`, `orders`, `products`, дундын `ui.tsx`
- `context/auth.tsx`: нэвтрэлт, `user.role`. `context/checkout.tsx`: төлбөрийн мөрүүд
- `context/orders.tsx`: хэрэглэгчийн захиалгыг идэвхтэй үед 10 секунд тутам
  шинэчилж, төлөв өөрчлөгдвөл локал мэдэгдэл гаргана (апп нээлттэй үед л)
- `lib/supabase.ts`: client. Тохируулаагүй бол `null`, цэс жишээ өгөгдлөөр ажиллана
- `lib/products.ts`, `lib/orders.ts`: Supabase-ийн бүх хүсэлт энд байна
- `supabase/migrations/20261220000000_init.sql`: хүснэгт, RLS, функц, эхний өгөгдөл
- `ios/` нь gitignore-д байгаа, үүсгэгддэг хавтас

`@/` нь эхлээд `src/`, дараа нь төслийн үндсэн хавтас руу заана.

## Дүрэм

- Эрхийг RLS хамгаална. `admin/_layout.tsx`-ийн шалгалт зөвхөн дэлгэц нууна.
- Admin зөвхөн `/admin` харна: `src/app/_layout.tsx`-ийн `AdminGate` хэрэглэгчийн
  дэлгэцүүдээс шилжүүлнэ.
- Захиалга зөвхөн `place_order` функцээр үүснэ. Үнийг сан тооцож,
  `expected_total` зөрвөл `price_changed` алдаа өгнө.
- `order_items` нэр, үнийг хуулж хадгална. Бүтээгдэхүүнийг устгахгүй,
  `is_active = false` болгож нууна.
- Орчны хувьсагч: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `.env.local` дотор. Expo `NEXT_PUBLIC_` угтварыг уншихгүй. Өөрчилсний дараа
  Metro-г дахин асаана. Secret / `service_role` key-г апп-д хэзээ ч хийхгүй.
- `babel.config.js`-д `nativewind/babel` бүү нэм: web бүхэлдээ 500 алдаа өгнө.
  className-ийг Metro-ийн `withNativewind` хариуцдаг.
- Native сан нэмсний дараа `ios/` дотор `pod install` хийж, апп-ыг дахин build хийнэ.

## Шалгах

- `npx tsc --noEmit`: `components/ui/alert-dialog`, `components/ui/calendar`-ийн
  2 алдаа өмнөөс байсан. Өөр алдаа гарах ёсгүй.
- Автомат тест байхгүй.

## Хийсэн өөрчлөлт (2026-12-20)

- Кодонд бичсэн бүтээгдэхүүн, хуурамч нэвтрэлтийг Supabase-аар сольсон
- Захиалга санд хадгалагддаг болсон, амжилттай болмогц сагс цэвэрлэгдэнэ
- Admin: тойм, захиалгын төлөв, бүтээгдэхүүн нэмэх/засах/нуух, зураг оруулах
- Нууц үггүй нэвтрүүлдэг байсан Gmail товчийг авсан
- Web-ийн 500 алдааг зассан
- `@supabase/supabase-js`, `expo-image-picker` нэмсэн

RLS болон захиалгын урсгалыг iOS, web дээр локал орлуулагч сервертэй шалгасан.
Жинхэнэ Supabase холбогдсон, migration ажилласан: цэс уншигдаж, `orders`,
`profiles` нэвтрээгүй хүнд хаалттай. Нэвтэрсэн урсгал, Android шалгаагүй.

## Үлдсэн ажил

1. Эхний админыг тохируулж, бүртгэл, захиалга, admin урсгалыг жинхэнэ Supabase
   дээр шалгах
2. Жинхэнэ төлбөр: QPay, SocialPay, карт одоо мөнгө авалгүй "Төлбөр амжилттай"
   гэж харуулдаг, admin-ий орлогод ч тооцогддог
3. Хүргэлтийн хаяг, утасны дугаар авах
4. Google нэвтрэлт (хүсвэл)
5. Android дээр шалгах
6. Апп хаалттай үед захиалгын push мэдэгдэл илгээх (серверийн функц хэрэгтэй)
