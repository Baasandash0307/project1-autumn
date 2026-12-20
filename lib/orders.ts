import type { CheckoutLine } from "@/context/checkout";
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
  profiles: { name: string; email: string } | null;
  order_items: { id: number; name: string; price: number; quantity: number }[];
};

export type MyOrder = Omit<Order, "profiles">;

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

const placeOrderErrors: Record<string, string> = {
  not_authenticated: "Нэвтрэлт дууссан байна. Дахин нэвтэрнэ үү.",
  price_changed: "Үнэ өөрчлөгдсөн байна. Сагс руугаа буцаж шалгана уу.",
  product_unavailable:
    "Зарим бүтээгдэхүүн дууссан байна. Сагс руугаа буцаж шалгана уу.",
};

/** Амжилттай бол null, үгүй бол хэрэглэгчид харуулах алдаа буцаана. */
export async function placeOrder(
  lines: CheckoutLine[],
  total: number,
  method: PaymentMethod,
): Promise<string | null> {
  if (!supabase) return NOT_CONFIGURED;

  const { error } = await supabase.rpc("place_order", {
    items: lines.map((line) => ({
      product_id: line.id,
      quantity: line.quantity,
    })),
    payment_method: method,
    expected_total: total,
  });

  if (!error) return null;

  return (
    placeOrderErrors[error.message] ??
    "Захиалга илгээж чадсангүй. Холболтоо шалгаад дахин оролдоно уу."
  );
}

export async function fetchOrders(statuses: OrderStatus[]): Promise<Order[]> {
  if (!supabase) throw new Error(NOT_CONFIGURED);

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, status, payment_method, total, created_at, profiles(name, email), order_items(id, name, price, quantity)",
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
      "id, status, payment_method, total, created_at, order_items(id, name, price, quantity)",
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
