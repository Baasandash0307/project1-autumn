import { mapUrl } from "@/lib/location";
import {
  changeStatus,
  fetchOrders,
  nextStatus,
  orderCoordinates,
  paymentLabels,
  statusLabels,
  type Order,
  type OrderStatus,
} from "@/lib/orders";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { Button, Card, Chip, colors, Message, money } from "./ui";

const REFRESH_MS = 20_000;

const filters: { label: string; statuses: OrderStatus[] }[] = [
  { label: "Идэвхтэй", statuses: ["new", "preparing", "delivering"] },
  { label: statusLabels.new, statuses: ["new"] },
  { label: statusLabels.preparing, statuses: ["preparing"] },
  { label: statusLabels.delivering, statuses: ["delivering"] },
  { label: statusLabels.done, statuses: ["done"] },
  { label: statusLabels.cancelled, statuses: ["cancelled"] },
];

function orderTime(value: string) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminOrders() {
  const [filter, setFilter] = useState(0);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;

    try {
      const next = await fetchOrders(filters[filter].statuses);
      if (current !== request.current) return;
      setOrders(next);
      setError(null);
    } catch {
      if (current === request.current) {
        setError("Захиалга ачаалж чадсангүй. Холболтоо шалгана уу.");
      }
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => void load(), REFRESH_MS);
      return () => clearInterval(timer);
    }, [load]),
  );

  const open = async (url: string, message: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      setError(message);
    }
  };

  const move = async (order: Order, status: OrderStatus) => {
    setBusyId(order.id);
    let failure: string | null = null;

    try {
      if (!(await changeStatus(order, status))) {
        failure = `#${order.id} захиалгын төлөв аль хэдийн өөрчлөгдсөн байна.`;
      }
    } catch {
      failure = `#${order.id} захиалгын төлөвийг сольж чадсангүй.`;
    }

    setCancellingId(null);
    await load();
    setBusyId(null);
    if (failure) setError(failure);
  };

  return (
    <>
      <View style={styles.filters}>
        {filters.map((item, index) => (
          <Chip
            key={item.label}
            label={item.label}
            selected={filter === index}
            onPress={() => {
              if (filter === index) return;
              setFilter(index);
              setOrders(null);
              setError(null);
            }}
          />
        ))}
      </View>

      {error && <Message isError text={error} />}
      {!orders && !error && <Message text="Ачаалж байна..." />}
      {orders?.length === 0 && <Message text="Захиалга алга байна." />}

      {orders?.map((order) => {
        const next = nextStatus[order.status];
        const busy = busyId !== null;
        const coordinates = orderCoordinates(order);

        return (
          <Card key={order.id}>
            <View style={styles.row}>
              <Text style={styles.number}>#{order.id}</Text>
              <Text style={styles.status}>{statusLabels[order.status]}</Text>
            </View>

            <Text style={styles.muted}>
              {order.profiles?.email ?? "Устгасан хэрэглэгч"} ·{" "}
              {orderTime(order.created_at)}
            </Text>

            {order.address && order.phone && (
              <View style={styles.delivery}>
                <Text selectable style={styles.address}>
                  {order.address}
                </Text>
                <View style={styles.actions}>
                  <Button
                    secondary
                    label={`Залгах: ${order.phone}`}
                    onPress={() =>
                      void open(
                        `tel:${order.phone}`,
                        `Залгаж чадсангүй. Дугаар: ${order.phone}`,
                      )
                    }
                  />
                  {coordinates && (
                    <Button
                      secondary
                      label="Газрын зураг"
                      onPress={() =>
                        void open(
                          mapUrl(coordinates),
                          "Газрын зураг нээж чадсангүй.",
                        )
                      }
                    />
                  )}
                </View>
              </View>
            )}

            <View style={styles.items}>
              {order.order_items.map((item) => (
                <View key={item.id} style={styles.row}>
                  <Text style={styles.text}>
                    {item.name} × {item.quantity}
                  </Text>
                  <Text style={styles.text}>
                    {money(item.price * item.quantity)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.row}>
              <Text style={styles.muted}>
                {paymentLabels[order.payment_method]}
                {order.payment_method === "cash" ? "" : " (төлбөр шалгаагүй)"}
              </Text>
              <Text style={styles.total}>{money(order.total)}</Text>
            </View>

            {next && (
              <View style={styles.actions}>
                {cancellingId === order.id ? (
                  <>
                    <Button
                      label="Тийм, цуцлах"
                      disabled={busy}
                      onPress={() => move(order, "cancelled")}
                    />
                    <Button
                      secondary
                      label="Болих"
                      disabled={busy}
                      onPress={() => setCancellingId(null)}
                    />
                  </>
                ) : (
                  <>
                    <Button
                      label={`${statusLabels[next]} болгох`}
                      disabled={busy}
                      onPress={() => move(order, next)}
                    />
                    <Button
                      secondary
                      label="Цуцлах"
                      disabled={busy}
                      onPress={() => setCancellingId(order.id)}
                    />
                  </>
                )}
              </View>
            )}
          </Card>
        );
      })}

      {orders?.length === 100 && (
        <Message text="Сүүлийн 100 захиалгыг харуулж байна." />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  number: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
  },
  status: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: colors.field,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
  },
  delivery: {
    gap: 10,
  },
  address: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  items: {
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  text: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 14,
  },
  total: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
