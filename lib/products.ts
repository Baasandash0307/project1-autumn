import { NOT_CONFIGURED, supabase } from "@/lib/supabase";
import * as ImagePicker from "expo-image-picker";

export type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  prep_minutes: number;
  rating: number | null;
  image_url: string | null;
  is_active: boolean;
};

export type ProductInput = Omit<Product, "id" | "rating">;

// Анхны ангиллууд санд англиар хадгалагдсан тул уншихдаа орчуулна.
// Admin бүтээгдэхүүнийг засаж хадгалбал санд монголоор бичигдэнэ.
const categoryLabels: Record<string, string> = {
  Classic: "Сонгодог",
  Cheese: "Бяслагтай",
  Spicy: "Халуун ногоотой",
};

/** Admin-ий сонгох ангиллууд. Шинэ ангиллыг энд нэмнэ. */
export const defaultCategories = Object.values(categoryLabels);

const localize = (products: Product[]) =>
  products.map((product) => ({
    ...product,
    category: categoryLabels[product.category] ?? product.category,
  }));

const COLUMNS =
  "id, name, category, price, description, prep_minutes, rating, image_url, is_active";

// Supabase холбоогүй үед л харагдах жишээ өгөгдөл.
const demoProducts: Product[] = [
  {
    id: 1,
    name: "Classic Burger",
    category: "Classic",
    price: 15900,
    rating: 4.9,
    prep_minutes: 15,
    description:
      "Шүүслэг үхрийн мах, шинэ ногоо, бяслаг болон тусгай соустай бургер.",
    image_url: null,
    is_active: true,
  },
  {
    id: 2,
    name: "Double Cheese",
    category: "Cheese",
    price: 19900,
    rating: 4.8,
    prep_minutes: 20,
    description: "Давхар мах, хайлсан бяслагтай амтлаг бургер.",
    image_url: null,
    is_active: true,
  },
  {
    id: 3,
    name: "Spicy Burger",
    category: "Spicy",
    price: 17900,
    rating: 4.7,
    prep_minutes: 15,
    description: "Халуун ногоотой соус, шаржигнуур ногоотой бургер.",
    image_url: null,
    is_active: true,
  },
  {
    id: 4,
    name: "Cheese Special",
    category: "Cheese",
    price: 21900,
    rating: 4.9,
    prep_minutes: 20,
    description: "Бяслагт дуртай хүмүүст зориулсан тусгай бургер.",
    image_url: null,
    is_active: true,
  },
];

/** Нүүр хуудасны цэс: зөвхөн идэвхтэй бүтээгдэхүүн. */
export async function fetchMenu(): Promise<Product[]> {
  if (!supabase) return localize(demoProducts);

  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .eq("is_active", true)
    .order("id");

  if (error) throw error;
  return localize(data);
}

/** Admin: нуусан бүтээгдэхүүнийг оруулаад бүгд. */
export async function fetchAllProducts(): Promise<Product[]> {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .order("id");

  if (error) throw error;
  return localize(data);
}

export async function saveProduct(
  id: number | null,
  input: Partial<ProductInput>,
) {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const table = supabase.from("products");
  const { error } = await (id === null
    ? table.insert(input).select("id").single()
    : table.update(input).eq("id", id).select("id").single());

  if (error) throw error;
}

export async function deleteProduct(id: number) {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;
  // Эрхгүй бол сан алдаа өгөлгүй 0 мөр устгадаг.
  if (data.length === 0) throw new Error("not_deleted");
}

/** Зураг сонгож байршуулаад нийтийн URL буцаана. Болиулбал null. */
export async function pickAndUploadImage(): Promise<string | null> {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
    base64: true,
  });

  const asset = result.canceled ? null : result.assets[0];
  if (!asset?.base64) return null;

  const contentType = asset.mimeType ?? "image/jpeg";
  const extension = contentType.split("/")[1] ?? "jpeg";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const bytes = Uint8Array.from(atob(asset.base64), (char) =>
    char.charCodeAt(0),
  );

  const bucket = supabase.storage.from("product-images");
  const { error } = await bucket.upload(path, bytes.buffer, { contentType });

  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}
