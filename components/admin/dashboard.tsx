import { fetchStats, type AdminStats } from "@/lib/orders";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  Button,
  Card,
  colors,
  Icon,
  Message,
  money,
  SectionTitle,
  type IconName,
} from "./ui";

const CHART_HEIGHT = 170;

const shortDay = (day: string) => {
  const [, month, date] = day.split("-");
  return `${Number(month)}/${Number(date)}`;
};

// 1250000 -> "1.3 сая", 85000 -> "85 мян"
const compact = (value: number) => {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))} сая`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} мян`;
  return String(value);
};

// Тэнхлэгийн дээд утгыг 1, 2, 2.5, 5 × 10ⁿ болгож дугуйлна.
const niceMax = (value: number) => {
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((item) => item * power >= value) ?? 10;
  return step * power;
};

function Tile({
  label,
  value,
  icon,
  note,
}: {
  label: string;
  value: string;
  icon: IconName;
  note?: string;
}) {
  return (
    <View style={styles.tile}>
      <View style={styles.tileTop}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.tileIcon}>
          <Icon name={icon} size={16} color={colors.accent} />
        </View>
      </View>
      <Text style={styles.tileValue}>{value}</Text>
      {note && <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

function RevenueChart({ days }: { days: AdminStats["days"] }) {
  const [selected, setSelected] = useState(days.length - 1);
  const top = niceMax(Math.max(...days.map((item) => item.revenue), 1));
  const current = days[selected];
  const ticks = [top, top / 2, 0];

  return (
    <Card style={styles.chartCard}>
      <SectionTitle title="Сүүлийн 7 хоногийн орлого" />
      <View accessibilityLiveRegion="polite" style={styles.detailRow}>
        <Text style={styles.detailValue}>{money(current.revenue)}</Text>
        <Text style={styles.detail}>
          {`${shortDay(current.day)} · ${current.orders} захиалга`}
        </Text>
      </View>

      <View style={styles.chartArea}>
        <View style={styles.axis}>
          {ticks.map((tick) => (
            <Text key={tick} style={styles.tick}>
              {compact(tick)}
            </Text>
          ))}
        </View>

        <View style={styles.plotArea}>
          {ticks.map((tick, index) => (
            <View
              key={tick}
              style={[
                styles.grid,
                { top: (index / (ticks.length - 1)) * CHART_HEIGHT },
                index === ticks.length - 1 && styles.baseline,
              ]}
            />
          ))}

          <View style={styles.bars}>
            {days.map((item, index) => {
              const active = index === selected;

              return (
                <Pressable
                  key={item.day}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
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
                              : Math.max(4, (item.revenue / top) * CHART_HEIGHT),
                          opacity: active ? 1 : 0.45,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.day, active && styles.daySelected]}>
                    {shortDay(item.day)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Card>
  );
}

function TopProducts({ items }: { items: AdminStats["top_products"] }) {
  const highest = Math.max(...items.map((item) => item.quantity), 1);

  return (
    <Card style={styles.topCard}>
      <SectionTitle title="Их зарагдсан" right={<Text style={styles.note}>7 хоног</Text>} />
      {items.length === 0 ? (
        <Message text="Захиалга алга байна." />
      ) : (
        items.map((item, index) => (
          <View key={item.name} style={styles.topRow}>
            <View style={[styles.rank, index === 0 && styles.rankFirst]}>
              <Text style={[styles.rankText, index === 0 && styles.rankTextFirst]}>
                {index + 1}
              </Text>
            </View>
            <View style={styles.topText}>
              <View style={styles.topLine}>
                <Text style={styles.rowText} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.rowValue}>{item.quantity} ш</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${(item.quantity / highest) * 100}%` },
                  ]}
                />
              </View>
            </View>
          </View>
        ))
      )}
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
  const weekOrders = stats.days.reduce((sum, item) => sum + item.orders, 0);

  return (
    <>
      <View style={styles.tiles}>
        <Tile icon="trend" label="Өнөөдрийн орлого" value={money(today.revenue)} />
        <Tile icon="bag" label="Өнөөдрийн захиалга" value={String(today.orders)} />
        <Tile
          icon="clock"
          label="Идэвхтэй захиалга"
          value={String(stats.open_orders)}
          note="Шинэ, бэлтгэж, хүргэж буй"
        />
        <Tile
          icon="calendar"
          label="7 хоногийн орлого"
          value={money(week)}
          note={`${weekOrders} захиалга`}
        />
      </View>

      <View style={styles.panels}>
        <RevenueChart days={stats.days} />
        <TopProducts items={stats.top_products} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  tile: {
    flexGrow: 1,
    flexBasis: 200,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 10,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    flexShrink: 1,
    color: colors.muted,
    fontSize: 13,
    fontWeight: "500",
  },
  tileValue: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "800",
  },
  note: {
    color: colors.muted,
    fontSize: 12,
  },
  panels: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    alignItems: "flex-start",
  },
  chartCard: {
    flexGrow: 2,
    flexShrink: 1,
    flexBasis: 420,
  },
  topCard: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 280,
    gap: 16,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 10,
  },
  detailValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
  },
  detail: {
    color: colors.muted,
    fontSize: 13,
  },
  chartArea: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  axis: {
    height: CHART_HEIGHT,
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: -7,
    marginBottom: 7,
  },
  tick: {
    color: colors.muted,
    fontSize: 11,
  },
  plotArea: {
    flex: 1,
  },
  grid: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.line,
  },
  baseline: {
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  bars: {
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
  },
  bar: {
    width: "56%",
    maxWidth: 36,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    backgroundColor: colors.mark,
  },
  day: {
    color: colors.muted,
    fontSize: 12,
  },
  daySelected: {
    color: colors.text,
    fontWeight: "700",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.field,
    alignItems: "center",
    justifyContent: "center",
  },
  rankFirst: {
    backgroundColor: colors.accent,
  },
  rankText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  rankTextFirst: {
    color: colors.screen,
  },
  topText: {
    flex: 1,
    gap: 6,
  },
  topLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  rowText: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: "500",
  },
  rowValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.field,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: colors.mark,
  },
});
