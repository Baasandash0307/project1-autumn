import { useAuth } from "@/context/auth";
import { OrderProgress } from "@/components/orders";
import { useCheckout, type CheckoutLine } from "@/context/checkout";
import { useOrders } from "@/context/orders";
import { customerStatusLabels, isActiveStatus } from "@/lib/orders";
import { fetchMenu, type Product } from "@/lib/products";
import { BlurView } from "expo-blur";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

type Tab = "home" | "favorites" | "cart";

const GAP = 14;
const burgerImage = require("../../assets/images/burger1.png");

const imageOf = (dish: Product) =>
  dish.image_url ? { uri: dish.image_url } : burgerImage;

const metadataOf = (dish: Product) =>
  `${dish.rating === null ? "" : `★ ${dish.rating.toFixed(1)} · `}${dish.prep_minutes} мин`;

const tabs = [
  { key: "home", icon: "⌂", label: "Нүүр" },
  { key: "favorites", icon: "♡", label: "Дуртай" },
  { key: "cart", icon: "🛒", label: "Сагс" },
] as const;

const money = (value: number) => `${value.toLocaleString()}₮`;

export default function HomePage() {
  const router = useRouter();
  const { isAdmin, isLoggedIn, isReady, user } = useAuth();
  const { beginCheckout, settledId } = useCheckout();
  const { orders } = useOrders();
  const activeOrders =
    orders?.filter((order) => isActiveStatus(order.status)) ?? [];
  const [dishes, setDishes] = useState<Product[]>([]);
  const [menuState, setMenuState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [tab, setTab] = useState<Tab>("home");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [cart, setCart] = useState<number[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  const pendingOrder = useRef(false);
  const seenSettlement = useRef(0);
  const insets = useSafeAreaInsets();

  const loadMenu = useCallback(async () => {
    try {
      const menu = await fetchMenu();
      const ids = new Set(menu.map((dish) => dish.id));

      setDishes(menu);
      setMenuState("ready");
      // Цэснээс хасагдсан бүтээгдэхүүнийг сагснаас авна.
      setCart((previous) => previous.filter((id) => ids.has(id)));
    } catch {
      setMenuState((previous) => (previous === "ready" ? previous : "error"));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadMenu();
    }, [loadMenu]),
  );

  const categories = ["All", ...new Set(dishes.map((dish) => dish.category))];

  const cardWidth = Math.max(0, (gridWidth - GAP) / 2);

  const toggleFavorite = (id: number) => {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const addToCart = (id: number) => {
    setCart((previous) => [...previous, id]);
  };

  const removeFromCart = (id: number) => {
    setCart((previous) => {
      const next = [...previous];
      const index = next.indexOf(id);
      if (index !== -1) next.splice(index, 1);
      return next;
    });
  };

  const visibleDishes = dishes.filter((dish) => {
    const matchesSearch = dish.name
      .toLowerCase()
      .includes(query.trim().toLowerCase());

    const matchesCategory = category === "All" || dish.category === category;

    const matchesTab =
      tab === "home" ||
      (tab === "favorites" && favorites.includes(dish.id)) ||
      (tab === "cart" && cart.includes(dish.id));

    return matchesSearch && matchesTab && (tab !== "home" || matchesCategory);
  });

  const total = cart.reduce(
    (sum, id) => sum + (dishes.find((dish) => dish.id === id)?.price ?? 0),
    0,
  );

  const openPayment = () => {
    const counts = new Map<number, number>();

    cart.forEach((id) => {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    });

    const lines: CheckoutLine[] = [...counts.entries()].flatMap(
      ([id, quantity]) => {
        const dish = dishes.find((item) => item.id === id);
        return dish ? [{ id, name: dish.name, quantity, price: dish.price }] : [];
      },
    );

    pendingOrder.current = false;
    beginCheckout(lines);
    router.push("/payment");
  };

  const handleCheckout = () => {
    if (cart.length === 0 || !isReady) return;

    if (!isLoggedIn) {
      pendingOrder.current = true;
      router.push("/login");
      return;
    }

    openPayment();
  };

  // Нэвтрээд буцаж ирвэл төлбөр рүү үргэлжлүүлж, нэвтрэлгүй ирвэл цуцална.
  useFocusEffect(
    useCallback(() => {
      if (!pendingOrder.current) return;

      if (isLoggedIn && !isAdmin) openPayment();
      else pendingOrder.current = false;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoggedIn, isAdmin]),
  );

  useEffect(() => {
    if (settledId === seenSettlement.current) return;

    seenSettlement.current = settledId;
    setCart([]);
    setTab("home");
  }, [settledId]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.muted}>
              {isLoggedIn ? "Тавтай морил" : "Сайн байна уу"}
            </Text>
            <Text style={styles.brand}>Foodie.</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isLoggedIn ? "Профайл" : "Нэвтрэх"}
            onPress={() => {
              if (!isLoggedIn) {
                router.push("/login?next=profile");
                return;
              }

              router.push("/profile");
            }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>
              {user ? user.name.charAt(0).toUpperCase() : "F"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.search}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Хоол хайх"
            placeholderTextColor="#777B89"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            selectionColor="#FF7668"
          />
          {query.length > 0 && (
            <Pressable
              hitSlop={10}
              onPress={() => setQuery("")}
              accessibilityLabel="Хайлтыг арилгах"
            >
              <Text style={styles.clear}>×</Text>
            </Pressable>
          )}
        </View>

        {tab === "home" && activeOrders.length > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/orders")}
            style={({ pressed }) => [
              styles.orderBanner,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.orderBannerRow}>
              <Text style={styles.orderBannerTitle}>
                {customerStatusLabels[activeOrders[0].status]}
              </Text>
              <Text style={styles.accent}>Харах →</Text>
            </View>
            <Text style={styles.muted}>
              Захиалга #{activeOrders[0].id}
              {activeOrders.length > 1
                ? ` · өөр ${activeOrders.length - 1} захиалга`
                : ""}
            </Text>
            <OrderProgress status={activeOrders[0].status} />
          </Pressable>
        )}

        {tab === "home" && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Ангилал</Text>
              <Pressable onPress={() => setCategory("All")}>
                <Text style={styles.accent}>Бүгд →</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categories}
            >
              {categories.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[styles.chip, category === item && styles.activeChip]}
                >
                  <Text style={styles.chipText}>
                    {item === "All" ? "🍔  Бүх хоол" : item}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {tab === "home"
              ? "Бүтээгдэхүүн"
              : tab === "favorites"
                ? "Таны дуртай"
                : "Таны сагс"}
          </Text>
          <Text style={styles.muted}>{visibleDishes.length} хоол</Text>
        </View>

        <View
          style={styles.grid}
          onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
        >
          {gridWidth > 0 &&
            visibleDishes.map((dish) => {
              const quantity = cart.filter((id) => id === dish.id).length;

              return (
                <Pressable
                  key={dish.id}
                  style={[styles.card, { width: cardWidth }]}
                  onPress={() => setSelected(dish)}
                >
                  <View style={styles.plate}>
                    <Image
                      source={imageOf(dish)}
                      style={dish.image_url ? styles.photo : styles.foodImage}
                      resizeMode={dish.image_url ? "cover" : "contain"}
                    />
                  </View>

                  <Text style={styles.dishName}>{dish.name}</Text>

                  <Text style={styles.metadata}>
                    {metadataOf(dish)}
                  </Text>

                  <View style={styles.cardBottom}>
                    <Text style={styles.price}>{money(dish.price)}</Text>

                    <Pressable
                      hitSlop={10}
                      accessibilityLabel="Дуртайд нэмэх, хасах"
                      onPress={(event) => {
                        event.stopPropagation();
                        toggleFavorite(dish.id);
                      }}
                    >
                      <Text
                        style={[
                          styles.heart,
                          favorites.includes(dish.id) && styles.accent,
                        ]}
                      >
                        {favorites.includes(dish.id) ? "♥" : "♡"}
                      </Text>
                    </Pressable>
                  </View>

                  {tab === "cart" && (
                    <View style={styles.quantityRow}>
                      <Pressable
                        hitSlop={8}
                        onPress={(event) => {
                          event.stopPropagation();
                          removeFromCart(dish.id);
                        }}
                      >
                        <Text style={styles.quantityButton}>−</Text>
                      </Pressable>

                      <Text style={styles.chipText}>{quantity}</Text>

                      <Pressable
                        hitSlop={8}
                        onPress={(event) => {
                          event.stopPropagation();
                          addToCart(dish.id);
                        }}
                      >
                        <Text style={styles.quantityButton}>+</Text>
                      </Pressable>
                    </View>
                  )}
                </Pressable>
              );
            })}
        </View>

        {menuState === "error" && (
          <Pressable accessibilityRole="button" onPress={loadMenu}>
            <Text style={styles.empty}>
              Цэс ачаалж чадсангүй. Дарж дахин оролдоно уу.
            </Text>
          </Pressable>
        )}

        {menuState === "ready" && visibleDishes.length === 0 && (
          <Text style={styles.empty}>
            {tab === "favorites"
              ? "Дуртай хоолоо ♡ дарж нэмээрэй."
              : tab === "cart"
                ? "Таны сагс хоосон байна."
                : "Хоол олдсонгүй."}
          </Text>
        )}

        {tab === "cart" && cart.length > 0 && (
          <>
            <View style={styles.total}>
              <Text style={styles.sectionTitle}>Төлөх дүн</Text>
              <Text style={styles.price}>{money(total)}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={handleCheckout}
              style={({ pressed }) => [
                styles.checkoutButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.checkoutText}>Захиалах</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {/* ScrollView-ийн дараа байрласан blur navigation. */}
      <View
        pointerEvents={selected ? "none" : "auto"}
        style={[styles.navigation, selected && styles.navigationHidden]}
      >
        <BlurView
          intensity={75}
          tint="dark"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {tabs.map((item) => (
          <Pressable
            key={item.key}
            style={styles.navItem}
            onPress={() => {
              setTab(item.key);
              setQuery("");
            }}
          >
            <Text style={[styles.navIcon, tab === item.key && styles.accent]}>
              {item.icon}
            </Text>
            <Text style={[styles.navLabel, tab === item.key && styles.accent]}>
              {item.label}
              {item.key === "cart" && cart.length > 0
                ? ` (${cart.length})`
                : ""}
            </Text>
          </Pressable>
        ))}
      </View>

      <Modal
        visible={selected !== null}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
        statusBarTranslucent
      >
        {selected && (
          <View
            style={[
              styles.screen,
              {
                paddingTop: insets.top,
                paddingBottom: insets.bottom,
              },
            ]}
          >
            <View style={styles.detailHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Буцах"
                onPress={() => setSelected(null)}
                style={styles.headerButton}
              >
                <Text style={styles.back}>‹</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Дуртайд нэмэх, хасах"
                onPress={() => toggleFavorite(selected.id)}
                style={styles.headerButton}
              >
                <Text
                  style={[
                    styles.heart,
                    favorites.includes(selected.id) && styles.accent,
                  ]}
                >
                  {favorites.includes(selected.id) ? "♥" : "♡"}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.detailContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.largePlate}>
                <Image
                  source={imageOf(selected)}
                  style={selected.image_url ? styles.photo : styles.largeImage}
                  resizeMode={selected.image_url ? "cover" : "contain"}
                />
              </View>

              <Text style={styles.detailTitle}>{selected.name}</Text>
              <Text style={styles.description}>{selected.description}</Text>
              <Text style={styles.metadata}>
                {metadataOf(selected)}
              </Text>

              <Text style={styles.ingredientTitle}>Орц</Text>

              <View style={styles.ingredients}>
                {["🥩 Үхрийн мах", "🥬 Салат", "🧀 Бяслаг"].map((item) => (
                  <View key={item} style={styles.ingredient}>
                    <Text style={styles.chipText}>{item}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            <View style={styles.detailFooter}>
              <View>
                <Text style={styles.muted}>Үнэ</Text>
                <Text style={styles.price}>{money(selected.price)}</Text>
              </View>

              <Pressable
                style={styles.addButton}
                onPress={() => {
                  addToCart(selected.id);
                  setSelected(null);
                }}
              >
                <Text style={styles.addText}>+ Сагсанд нэмэх</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#24262F",
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 140,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },
  muted: {
    color: "#9094A3",
    fontSize: 12,
  },
  brand: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "700",
    marginTop: 5,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: "#FF7668",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#24262F",
    fontSize: 23,
    fontWeight: "800",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E2028",
    borderRadius: 18,
    paddingHorizontal: 18,
    height: 58,
  },
  searchIcon: {
    color: "#FF7668",
    fontSize: 30,
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
  },
  clear: {
    color: "#9094A3",
    fontSize: 25,
  },
  orderBanner: {
    marginTop: 18,
    padding: 18,
    borderRadius: 18,
    backgroundColor: "#32353F",
    gap: 10,
  },
  orderBannerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderBannerTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  section: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 28,
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "600",
  },
  accent: {
    color: "#FF7668",
  },
  categories: {
    gap: 10,
  },
  chip: {
    backgroundColor: "#32353F",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
  },
  activeChip: {
    backgroundColor: "#443333",
    borderColor: "#FF7668",
  },
  chipText: {
    color: "#E3E4EB",
    fontSize: 13,
  },

  grid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: GAP,
  },
  card: {
    backgroundColor: "#32353F",
    borderRadius: 24,
    padding: 12,
  },
  plate: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 9999,
    backgroundColor: "#1D1F25",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#41444F",
  },
  // Admin-ий оруулсан зураг дугуйг бүтэн дүүргэнэ.
  photo: {
    width: "100%",
    height: "100%",
    borderRadius: 9999,
  },
  foodImage: {
    width: "92%",
    height: "92%",
  },
  dishName: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  metadata: {
    color: "#9094A3",
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  price: {
    color: "#FF7668",
    fontSize: 17,
    fontWeight: "700",
  },
  heart: {
    color: "#B1B5C3",
    fontSize: 26,
  },
  quantityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  quantityButton: {
    color: "#FF7668",
    fontSize: 25,
  },
  empty: {
    color: "#9094A3",
    textAlign: "center",
    paddingVertical: 40,
  },
  total: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
  },
  checkoutButton: {
    marginTop: 18,
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: "#FF7668",
    alignItems: "center",
    justifyContent: "center",
  },
  checkoutText: {
    color: "#24262F",
    fontSize: 16,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }],
  },

  navigation: {
    position: "absolute",
    bottom: 32,
    left: 20,
    right: 20,
    zIndex: 1,
    flexDirection: "row",
    paddingVertical: 14,
    borderRadius: 50,
    overflow: "hidden",
    backgroundColor: "rgba(30,32,40,0.35)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  navigationHidden: {
    opacity: 0,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  navIcon: {
    color: "#9094A3",
    fontSize: 25,
  },
  navLabel: {
    color: "#9094A3",
    fontSize: 10,
  },

  detailHeader: {
    zIndex: 2,
    height: 56,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  headerButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  back: {
    color: "#FFFFFF",
    fontSize: 36,
    lineHeight: 40,
    includeFontPadding: false,
  },
  detailContent: {
    padding: 24,
    alignItems: "center",
  },
  largePlate: {
    width: "90%",
    aspectRatio: 1,
    backgroundColor: "#1D1F25",
    borderRadius: 9999,
    borderWidth: 3,
    borderColor: "#41444F",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  largeImage: {
    width: "92%",
    height: "92%",
  },
  detailTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
  },
  description: {
    color: "#9094A3",
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 14,
    marginBottom: 8,
  },
  ingredientTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    alignSelf: "flex-start",
    marginTop: 36,
    marginBottom: 16,
  },
  ingredients: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  ingredient: {
    backgroundColor: "#32353F",
    padding: 16,
    borderRadius: 16,
  },
  detailFooter: {
    padding: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  addButton: {
    backgroundColor: "#FF7668",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderRadius: 18,
  },
  addText: {
    color: "#24262F",
    fontWeight: "700",
    fontSize: 15,
  },
});
