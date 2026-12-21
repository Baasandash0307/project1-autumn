import { colors, Icon, WIDE, type IconName } from "@/components/admin/ui";
import { useAuth } from "@/context/auth";
import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const burgerImage = require("../../../assets/images/burger1.png");

const sections: {
  href: "/admin" | "/admin/orders" | "/admin/products";
  label: string;
  icon: IconName;
}[] = [
  { href: "/admin", label: "Тойм", icon: "dashboard" },
  { href: "/admin/orders", label: "Захиалга", icon: "receipt" },
  { href: "/admin/products", label: "Бүтээгдэхүүн", icon: "box" },
];

function todayText() {
  const now = new Date();
  return `${now.getFullYear()} оны ${now.getMonth() + 1}-р сарын ${now.getDate()}`;
}

function Brand() {
  return (
    <View style={styles.brand}>
      <View style={styles.logo}>
        <Image source={burgerImage} style={styles.logoImage} resizeMode="contain" />
      </View>
      <View>
        <Text style={styles.brandName}>Foodie</Text>
        <Text style={styles.brandTag}>admin</Text>
      </View>
    </View>
  );
}

// Энэ шалгалт зөвхөн дэлгэцийг нууна. Өгөгдлийг Supabase-ийн RLS хамгаална.
export default function AdminLayout() {
  const { user, isAdmin, isReady, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { width } = useWindowDimensions();

  if (!isReady) return <View style={styles.screen} />;
  if (!user) return <Redirect href="/login?next=admin" />;
  if (!isAdmin) return <Redirect href="/" />;

  const wide = width >= WIDE;
  const current =
    sections.find((section) => section.href === pathname) ?? sections[0];

  const content = (
    <ScrollView
      key={pathname}
      style={styles.scroll}
      contentContainerStyle={[styles.content, wide && styles.contentWide]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {wide && (
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>{current.label}</Text>
          <Text style={styles.pageDate}>{todayText()}</Text>
        </View>
      )}
      <Slot />
    </ScrollView>
  );

  if (wide) {
    return (
      <SafeAreaView style={[styles.screen, styles.row]}>
        <View style={styles.sidebar}>
          <Brand />

          <View style={styles.nav}>
            {sections.map((section) => {
              const selected = pathname === section.href;

              return (
                <Pressable
                  key={section.href}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => router.replace(section.href)}
                  style={({ hovered }) => [
                    styles.navItem,
                    hovered && styles.navHovered,
                    selected && styles.navSelected,
                  ]}
                >
                  <Icon
                    name={section.icon}
                    color={selected ? colors.accent : colors.muted}
                  />
                  <Text style={[styles.navText, selected && styles.navTextSelected]}>
                    {section.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.account}>
            <View style={styles.avatar}>
              <Icon name="user" size={16} color={colors.muted} />
            </View>
            <Text style={styles.email} numberOfLines={1}>
              {user.email}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Гарах"
              hitSlop={10}
              onPress={() => void logout()}
              style={({ hovered }) => [styles.iconButton, hovered && styles.navHovered]}
            >
              <Icon name="logout" size={18} color={colors.muted} />
            </Pressable>
          </View>
        </View>

        <View style={styles.main}>{content}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Brand />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Гарах"
            hitSlop={10}
            onPress={() => void logout()}
            style={styles.iconButton}
          >
            <Icon name="logout" size={18} color={colors.muted} />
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
                <Icon
                  name={section.icon}
                  size={16}
                  color={selected ? colors.accent : colors.muted}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.tabText, selected && styles.tabTextSelected]}
                >
                  {section.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.screen,
  },
  row: {
    flexDirection: "row",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  logoImage: {
    width: 30,
    height: 30,
  },
  brandName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  brandTag: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  sidebar: {
    width: 248,
    backgroundColor: colors.sidebar,
    borderRightWidth: 1,
    borderRightColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 24,
    gap: 32,
  },
  nav: {
    flex: 1,
    gap: 4,
  },
  navItem: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  navHovered: {
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  navSelected: {
    backgroundColor: colors.accentSoft,
  },
  navText: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: "500",
  },
  navTextSelected: {
    color: colors.text,
    fontWeight: "700",
  },
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  email: {
    flex: 1,
    color: colors.muted,
    fontSize: 13,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  main: {
    flex: 1,
  },
  header: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 14,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tabs: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    borderRadius: 14,
    backgroundColor: colors.field,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  tabSelected: {
    backgroundColor: colors.card,
  },
  tabText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "500",
  },
  tabTextSelected: {
    color: colors.text,
    fontWeight: "700",
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 60,
    gap: 16,
  },
  contentWide: {
    paddingHorizontal: 36,
    paddingTop: 32,
  },
  pageHeader: {
    gap: 4,
    marginBottom: 8,
  },
  pageTitle: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
  },
  pageDate: {
    color: colors.muted,
    fontSize: 14,
  },
});
