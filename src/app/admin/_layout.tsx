import { colors } from "@/components/admin/ui";
import { useAuth } from "@/context/auth";
import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const sections = [
  { href: "/admin", label: "Тойм" },
  { href: "/admin/orders", label: "Захиалга" },
  { href: "/admin/products", label: "Бүтээгдэхүүн" },
] as const;

// Энэ шалгалт зөвхөн дэлгэцийг нууна. Өгөгдлийг Supabase-ийн RLS хамгаална.
export default function AdminLayout() {
  const { user, isAdmin, isReady, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  if (!isReady) return <View style={styles.screen} />;
  if (!user) return <Redirect href="/login?next=admin" />;
  if (!isAdmin) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Foodie admin</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => void logout()}
          >
            <Text style={styles.link}>Гарах</Text>
          </Pressable>
        </View>

        <View style={styles.tabs}>
          {sections.map((section) => {
            const selected = pathname === section.href;

            return (
              <Pressable
                key={section.href}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => router.replace(section.href)}
                style={[styles.tab, selected && styles.tabSelected]}
              >
                <Text
                  style={[styles.tabText, selected && styles.tabTextSelected]}
                >
                  {section.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        key={pathname}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Slot />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.screen,
  },
  header: {
    width: "100%",
    maxWidth: 860,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
  },
  link: {
    color: colors.accent,
    fontSize: 14,
  },
  tabs: {
    flexDirection: "row",
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tab: {
    minHeight: 44,
    justifyContent: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabSelected: {
    borderBottomColor: colors.accent,
  },
  tabText: {
    color: colors.muted,
    fontSize: 15,
  },
  tabTextSelected: {
    color: colors.text,
    fontWeight: "600",
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 860,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 60,
    gap: 12,
  },
});
