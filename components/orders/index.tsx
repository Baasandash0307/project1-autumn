import { useAuth } from "@/context/auth";
import { useOrders } from "@/context/orders";
import {
  customerStatusLabels,
  type MyOrder,
  type OrderStatus,
} from "@/lib/orders";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const steps: OrderStatus[] = ["new", "preparing", "delivering", "done"];

const money = (value: number) => `${value.toLocaleString("en-US")}₮`;

function orderTime(value: string) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Захиалгын 4 шатны явц. Цуцалсан захиалгад харуулахгүй. */
export function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === "cancelled") return null;

  const current = steps.indexOf(status);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: steps.length, now: current + 1 }}
      style={styles.progress}
    >
      {steps.map((step, index) => (
        <View
          key={step}
          style={[styles.step, index <= current && styles.stepReached]}
        />
      ))}
    </View>
  );
}

function OrderCard({ order }: { order: MyOrder }) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.muted}>Захиалга #{order.id}</Text>
        <Text style={styles.muted}>{orderTime(order.created_at)}</Text>
      </View>

      <Text style={styles.status}>{customerStatusLabels[order.status]}</Text>
      <OrderProgress status={order.status} />

      <View style={styles.items}>
        {order.order_items.map((item) => (
          <Text key={item.id} style={styles.text}>
            {item.name} × {item.quantity}
          </Text>
        ))}
      </View>

      {order.address && (
        <Text style={styles.muted}>
          {order.address} · {order.phone}
        </Text>
      )}

      <View style={styles.row}>
        <Text style={styles.muted}>Нийт</Text>
        <Text style={styles.total}>{money(order.total)}</Text>
      </View>
    </View>
  );
}

export default function OrdersPage() {
  const router = useRouter();
  const { isLoggedIn, isReady } = useAuth();
  const { orders, failed, refresh } = useOrders();

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  if (!isReady) return <View style={styles.screen} />;
  if (!isLoggedIn) return <Redirect href="/login?next=orders" />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Буцах"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          style={styles.backButton}
        >
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Миний захиалга</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {failed && (
          <Pressable accessibilityRole="button" onPress={refresh}>
            <Text style={styles.message}>
              Захиалгын явцыг шинэчилж чадсангүй. Дарж дахин оролдоно уу.
            </Text>
          </Pressable>
        )}
        {!orders && !failed && (
          <Text style={styles.message}>Ачаалж байна...</Text>
        )}
        {orders?.length === 0 && (
          <Text style={styles.message}>Та захиалга хийгээгүй байна.</Text>
        )}
        {orders?.map((order) => <OrderCard key={order.id} order={order} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#24262F",
  },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  back: {
    color: "#FFFFFF",
    fontSize: 36,
    lineHeight: 40,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  content: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    backgroundColor: "#32353F",
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  muted: {
    color: "#A3A7B5",
    fontSize: 13,
  },
  status: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
  },
  progress: {
    flexDirection: "row",
    gap: 6,
  },
  step: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  stepReached: {
    backgroundColor: "#FF7668",
  },
  items: {
    gap: 6,
    paddingTop: 4,
  },
  text: {
    color: "#FFFFFF",
    fontSize: 14,
  },
  total: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  message: {
    color: "#A3A7B5",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingVertical: 24,
  },
});
