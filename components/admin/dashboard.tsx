import { fetchStats, type AdminStats } from "@/lib/orders";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, colors, Message, money } from "./ui";

const CHART_HEIGHT = 140;

const shortDay = (day: string) => {
  const [, month, date] = day.split("-");
  return `${Number(month)}/${Number(date)}`;
};

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.tileValue}>{value}</Text>
    </View>
  );
}

function RevenueChart({ days }: { days: AdminStats["days"] }) {
  const [selected, setSelected] = useState(days.length - 1);
  const highest = Math.max(...days.map((item) => item.revenue), 1);
  const current = days[selected];

  return (
    <Card>
      <Text style={styles.heading}>Сүүлийн 7 хоногийн орлого</Text>
      <Text style={styles.detail} accessibilityLiveRegion="polite">
        {`${shortDay(current.day)}: ${money(current.revenue)}, ${current.orders} захиалга`}
      </Text>

      <View style={styles.chart}>
        {days.map((item, index) => (
          <Pressable
            key={item.day}
            accessibilityRole="button"
            accessibilityState={{ selected: index === selected }}
            accessibilityLabel={`${shortDay(item.day)}: ${money(item.revenue)}, ${item.orders} захиалга`}
            onPress={() => setSelected(index)}
            onHoverIn={() => setSelected(index)}
            style={styles.slot}
          >
            <View style={styles.plot}>
              <View
                style={[
                  styles.bar,
                  {
                    height:
                      item.revenue === 0
                        ? 0
                        : Math.max(4, (item.revenue / highest) * CHART_HEIGHT),
                    opacity: index === selected ? 1 : 0.6,
                  },
                ]}
              />
            </View>
            <Text
              style={[styles.day, index === selected && styles.daySelected]}
            >
              {shortDay(item.day)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setStats(await fetchStats());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (failed) {
    return (
      <>
        <Message isError text="Тойм ачаалж чадсангүй." />
        <Button secondary label="Дахин оролдох" onPress={load} />
      </>
    );
  }

  if (!stats) return <Message text="Ачаалж байна..." />;

  const today = stats.days[stats.days.length - 1];
  const week = stats.days.reduce((sum, item) => sum + item.revenue, 0);

  return (
    <>
      <View style={styles.tiles}>
        <Tile label="Өнөөдрийн орлого" value={money(today.revenue)} />
        <Tile label="Өнөөдрийн захиалга" value={String(today.orders)} />
        <Tile label="Идэвхтэй захиалга" value={String(stats.open_orders)} />
        <Tile label="7 хоногийн орлого" value={money(week)} />
      </View>

      <RevenueChart days={stats.days} />

      <Card>
        <Text style={styles.heading}>Хамгийн их зарагдсан, 7 хоног</Text>
        {stats.top_products.length === 0 ? (
          <Message text="Захиалга алга байна." />
        ) : (
          stats.top_products.map((item) => (
            <View key={item.name} style={styles.row}>
              <Text style={styles.rowText}>{item.name}</Text>
              <Text style={styles.rowValue}>{item.quantity} ш</Text>
            </View>
          ))
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },
  label: {
    color: colors.muted,
    fontSize: 13,
  },
  tileValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
  },
  heading: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  detail: {
    color: colors.muted,
    fontSize: 14,
  },
  chart: {
    flexDirection: "row",
  },
  slot: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  plot: {
    width: "100%",
    height: CHART_HEIGHT,
    alignItems: "center",
    justifyContent: "flex-end",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.16)",
  },
  bar: {
    width: 24,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.mark,
  },
  day: {
    color: colors.muted,
    fontSize: 12,
  },
  daySelected: {
    color: colors.text,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  rowText: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },
  rowValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
});
