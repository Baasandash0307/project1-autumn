import type { CheckoutLine } from "@/context/checkout";
import type { Coordinates } from "@/lib/location";
import { NOT_CONFIGURED, supabase } from "@/lib/supabase";

export type OrderStatus =
  | "new"
  | "preparing"
  | "delivering"
  | "done"
  | "cancelled";

export type PaymentMethod = "qpay" | "socialpay" | "card" | "cash";

export type Order = {
  id: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  total: number;
  created_at: string;
  /** Хаяг нэмэхээс өмнөх захиалгад null. */
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  profiles: { name: string; email: string } | null;
  order_items: { id: number; name: string; price: number; quantity: number }[];
};

export type MyOrder = Omit<Order, "profiles">;

export type Delivery = {
  phone: string;
  address: string;
  coordinates: Coordinates | null;
};

export const orderCoordinates = ({
  latitude,
  longitude,
}: Pick<Order, "latitude" | "longitude">): Coordinates | null =>
  latitude === null || longitude === null ? null : { latitude, longitude };

export type AdminStats = {
  open_orders: number;
  days: { day: string; revenue: number; orders: number }[];
  top_products: { name: string; quantity: number }[];
};

export const statusLabels: Record<OrderStatus, string> = {
  new: "Шинэ",
  preparing: "Бэлтгэж байна",
  delivering: "Хүргэж байна",
  done: "Дууссан",
  cancelled: "Цуцалсан",
};

export const customerStatusLabels: Record<OrderStatus, string> = {
  new: "Захиалга илгээгдсэн",
  preparing: "Бэлтгэж байна",
  delivering: "Хүргэж байна",
  done: "Хүргэгдсэн",
  cancelled: "Цуцлагдсан",
};

export const isActiveStatus = (status: OrderStatus) =>
  status !== "done" && status !== "cancelled";

export const paymentLabels: Record<PaymentMethod, string> = {
  qpay: "QPay",
  socialpay: "SocialPay",
  card: "Карт",
  cash: "Бэлэн",
};

export const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  new: "preparing",
  preparing: "delivering",
  delivering: "done",
};

const placeOrderErrors = {
  not_authenticated: "Нэвтрэлт дууссан байна. Дахин нэвтэрнэ үү.",
  price_changed: "Үнэ өөрчлөгдсөн байна. Сагс руугаа буцаж шалгана уу.",
  product_unavailable:
    "Зарим бүтээгдэхүүн дууссан байна. Сагс руугаа буцаж шалгана уу.",
  invalid_phone: "Утасны дугаараа 8 оронтой тоогоор бичнэ үү.",
  invalid_address: "Хүргүүлэх хаягаа дэлгэрэнгүй бичнэ үү.",
};

/** "+976 9911-2233" зэргийг 8 оронтой болгоно. */
const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("976")
    ? digits.slice(3)
    : digits;
};

/** Хүргэлтийн мэдээллийг цэгцэлнэ, дутуу бол алдаа буцаана. */
export function checkDelivery(
  input: Delivery,
): { delivery: Delivery } | { error: string } {
  const phone = normalizePhone(input.phone);
  const address = input.address.trim();

  if (!/^\d{8}$/.test(phone)) return { error: placeOrderErrors.invalid_phone };
  if (address.length < 5) return { error: placeOrderErrors.invalid_address };

  return { delivery: { ...input, phone, address } };
}

/** Амжилттай бол null, үгүй бол хэрэглэгчид харуулах алдаа буцаана. */
export async function placeOrder(
  lines: CheckoutLine[],
  total: number,
  method: PaymentMethod,
  delivery: Delivery,
): Promise<string | null> {
  if (!supabase) return NOT_CONFIGURED;

  const { error } = await supabase.rpc("place_order", {
    items: lines.map((line) => ({
      product_id: line.id,
      quantity: line.quantity,
    })),
    payment_method: method,
    expected_total: total,
    delivery_phone: delivery.phone,
    delivery_address: delivery.address,
    delivery_latitude: delivery.coordinates?.latitude ?? null,
    delivery_longitude: delivery.coordinates?.longitude ?? null,
  });

  if (!error) return null;

  return (
    (placeOrderErrors as Record<string, string>)[error.message] ??
    "Захиалга илгээж чадсангүй. Холболтоо шалгаад дахин оролдоно уу."
  );
}

export async function fetchOrders(statuses: OrderStatus[]): Promise<Order[]> {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, status, payment_method, total, created_at, phone, address, latitude, longitude, profiles(name, email), order_items(id, name, price, quantity)",
    )
    .in("status", statuses)
    .order("created_at", { ascending: false })
    .limit(100)
    .overrideTypes<Order[], { merge: false }>();

  if (error) throw error;
  return data;
}

/** Хэрэглэгчийн өөрийн захиалгууд. Admin бүгдийг уншдаг тул заавал шүүнэ. */
export async function fetchMyOrders(userId: string): Promise<MyOrder[]> {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, status, payment_method, total, created_at, phone, address, latitude, longitude, order_items(id, name, price, quantity)",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20)
    .overrideTypes<MyOrder[], { merge: false }>();

  if (error) throw error;
  return data;
}

/** Өөр admin түрүүлж өөрчилсөн бол false буцаана. */
export async function changeStatus(order: Order, status: OrderStatus) {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", order.id)
    .eq("status", order.status)
    .select("id");

  if (error) throw error;
  return data.length === 1;
}

export async function fetchStats(): Promise<AdminStats> {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase.rpc("admin_stats");

  if (error) throw error;
  return data as AdminStats;
}
