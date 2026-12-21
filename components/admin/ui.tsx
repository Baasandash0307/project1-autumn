import type { OrderStatus } from "@/lib/orders";
import { Children, useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

export const colors = {
  screen: "#24262F",
  sidebar: "#1C1E25",
  card: "#32353F",
  field: "#1E2028",
  line: "rgba(255,255,255,0.08)",
  text: "#FFFFFF",
  muted: "#A3A7B5",
  accent: "#FF7668",
  accentSoft: "rgba(255,118,104,0.14)",
  // Графикийн багана: card өнгөн дээр шалгасан алхам.
  mark: "#F0604F",
  error: "#FF9A8F",
};

// Төлөв бүр өөрийн өнгөтэй, гэхдээ үргэлж нэрээ дагуулж харагдана.
export const statusColors: Record<OrderStatus, string> = {
  new: "#7FB2FF",
  preparing: "#F5C26B",
  delivering: "#B59CFF",
  done: "#6FD39A",
  cancelled: "#8E93A3",
};

export const money = (value: number) => `${value.toLocaleString("en-US")}₮`;

export const WIDE = 900;

const icons = {
  dashboard: (
    <>
      <Rect x="3" y="3" width="7" height="9" rx="1.5" />
      <Rect x="14" y="3" width="7" height="5" rx="1.5" />
      <Rect x="14" y="12" width="7" height="9" rx="1.5" />
      <Rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  receipt: (
    <>
      <Path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
      <Path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  box: (
    <>
      <Path d="M21 8 12 3 3 8v8l9 5 9-5Z" />
      <Path d="m3 8 9 5 9-5M12 13v8" />
    </>
  ),
  logout: <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  phone: (
    <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  ),
  pin: (
    <>
      <Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </>
  ),
  plus: <Path d="M12 5v14M5 12h14" />,
  pencil: <Path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />,
  trash: (
    <Path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  ),
  trend: <Path d="M22 7 13.5 15.5l-5-5L2 17M16 7h6v6" />,
  bag: (
    <Path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0" />
  ),
  clock: (
    <>
      <Circle cx="12" cy="12" r="10" />
      <Path d="M12 6v6l4 2" />
    </>
  ),
  calendar: (
    <>
      <Rect x="3" y="4" width="18" height="18" rx="2" />
      <Path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  user: (
    <>
      <Circle cx="12" cy="7" r="4" />
      <Path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    </>
  ),
  image: (
    <>
      <Rect x="3" y="3" width="18" height="18" rx="2" />
      <Circle cx="9" cy="9" r="2" />
      <Path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
    </>
  ),
  check: <Path d="M20 6 9 17l-5-5" />,
  x: <Path d="M18 6 6 18M6 6l12 12" />,
};

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 18,
  color = colors.text,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </Svg>
  );
}

type Variant = "primary" | "secondary" | "danger";

export function Button({
  label,
  onPress,
  disabled = false,
  secondary = false,
  variant,
  icon,
  grow = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  variant?: Variant;
  icon?: IconName;
  grow?: boolean;
}) {
  const kind: Variant = variant ?? (secondary ? "secondary" : "primary");
  const textColor =
    kind === "primary" ? colors.screen : kind === "danger" ? colors.error : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed, hovered }) => [
        styles.button,
        kind === "secondary" && styles.buttonSecondary,
        kind === "danger" && styles.buttonDanger,
        grow && styles.grow,
        hovered && !disabled && styles.hovered,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      {icon && <Icon name={icon} size={16} color={textColor} />}
      <Text style={[styles.buttonText, { color: textColor }, kind !== "primary" && styles.buttonTextLight]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ hovered }) => [
        styles.chip,
        hovered && !selected && styles.chipHovered,
        selected && styles.chipSelected,
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: `${color}22` }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

// Багануудыг ижил өргөнтэй байлгана: сүүлийн мөрөнд үлдсэн карт сунахгүй.
export function Grid({
  minWidth,
  children,
}: {
  minWidth: number;
  children: ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const columns = Math.max(1, Math.floor((width + GAP) / (minWidth + GAP)));
  const itemWidth = width ? (width - GAP * (columns - 1)) / columns : "100%";

  return (
    <View
      style={styles.grid}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {Children.map(children, (child) =>
        child ? <View style={{ width: itemWidth }}>{child}</View> : null,
      )}
    </View>
  );
}

const GAP = 16;

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  right,
}: {
  title: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{title}</Text>
      {right}
    </View>
  );
}

export function Message({
  text,
  isError = false,
}: {
  text: string;
  isError?: boolean;
}) {
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[styles.message, isError && styles.messageError]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonSecondary: {
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  buttonDanger: {
    borderColor: "rgba(255,154,143,0.35)",
    backgroundColor: "transparent",
  },
  grow: {
    flexGrow: 1,
  },
  hovered: {
    opacity: 0.88,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  buttonTextLight: {
    fontWeight: "600",
  },
  dimmed: {
    opacity: 0.55,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "transparent",
    justifyContent: "center",
  },
  chipHovered: {
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  chipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  chipText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "500",
  },
  chipTextSelected: {
    color: colors.text,
    fontWeight: "600",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badgeText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "600",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: GAP,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 12,
  },
  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  message: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 12,
  },
  messageError: {
    color: colors.error,
  },
});
