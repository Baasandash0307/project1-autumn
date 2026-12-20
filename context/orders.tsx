import { useAuth } from "@/context/auth";
import { notify } from "@/lib/notifications";
import {
  customerStatusLabels,
  fetchMyOrders,
  isActiveStatus,
  type MyOrder,
  type OrderStatus,
} from "@/lib/orders";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

const REFRESH_MS = 10_000;

type Snapshot = { userId: string; orders: MyOrder[] };

type OrdersContextValue = {
  /** Анх ачаалж дуустал null. */
  orders: MyOrder[] | null;
  failed: boolean;
  refresh: () => Promise<void>;
};

const OrdersContext = createContext<OrdersContextValue | null>(null);

/** Хэрэглэгчийн захиалгын явцыг дагаж, төлөв өөрчлөгдвөл мэдэгдэнэ. */
export function OrdersProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const userId = isAdmin ? null : (user?.id ?? null);

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const seen = useRef(new Map<number, OrderStatus>());

  const refresh = useCallback(async () => {
    if (!userId) return;

    const current = ++request.current;

    try {
      const orders = await fetchMyOrders(userId);
      if (current !== request.current) return;

      for (const order of orders) {
        const previous = seen.current.get(order.id);

        if (previous && previous !== order.status) {
          void notify(
            `Захиалга #${order.id}`,
            customerStatusLabels[order.status],
          );
        }

        seen.current.set(order.id, order.status);
      }

      setSnapshot({ userId, orders });
      setFailed(false);
    } catch {
      if (current === request.current) setFailed(true);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });

    return () => {
      subscription.remove();
      // Өмнөх хэрэглэгчийн хожуу ирсэн хариуг хаяна.
      request.current++;
      seen.current.clear();
    };
  }, [refresh]);

  // Өөр хэрэглэгчээр нэвтэрвэл өмнөх захиалгыг харуулахгүй.
  const orders = snapshot?.userId === userId ? snapshot.orders : null;
  const hasActive =
    orders?.some((order) => isActiveStatus(order.status)) ?? false;

  useEffect(() => {
    if (!hasActive) return;

    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [hasActive, refresh]);

  const value = useMemo(
    () => ({ orders, failed, refresh }),
    [orders, failed, refresh],
  );

  return (
    <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrdersContext);

  if (!context) {
    throw new Error("useOrders must be used within OrdersProvider");
  }

  return context;
}
