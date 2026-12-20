import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const colors = {
  screen: "#24262F",
  card: "#32353F",
  field: "#1E2028",
  line: "rgba(255,255,255,0.08)",
  text: "#FFFFFF",
  muted: "#A3A7B5",
  accent: "#FF7668",
  // Графикийн багана: card өнгөн дээр шалгасан алхам.
  mark: "#F0604F",
  error: "#FF9A8F",
};

export const money = (value: number) => `${value.toLocaleString("en-US")}₮`;

export function Button({
  label,
  onPress,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.buttonSecondary,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.buttonTextSecondary]}>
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
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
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
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonSecondary: {
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "transparent",
  },
  buttonText: {
    color: colors.screen,
    fontSize: 14,
    fontWeight: "700",
  },
  buttonTextSecondary: {
    color: colors.text,
    fontWeight: "600",
  },
  dimmed: {
    opacity: 0.6,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: colors.card,
    justifyContent: "center",
  },
  chipSelected: {
    borderColor: colors.accent,
    backgroundColor: "#493437",
  },
  chipText: {
    color: colors.text,
    fontSize: 13,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    gap: 12,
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
