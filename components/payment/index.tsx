import { useCheckout } from "@/context/checkout";
import { useOrders } from "@/context/orders";
import { notify } from "@/lib/notifications";
import {
  findAddress,
  getCurrentCoordinates,
  type Coordinates,
} from "@/lib/location";
import { checkDelivery, orderCoordinates, placeOrder } from "@/lib/orders";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const methods = [
  { id: "qpay", title: "QPay", detail: "Банкны аппаар төлөх" },
  { id: "socialpay", title: "SocialPay", detail: "Голомт банк" },
  { id: "card", title: "Банкны карт", detail: "Visa, Mastercard" },
  { id: "cash", title: "Бэлнээр", detail: "Хүргэлт дээр төлнө" },
] as const;

type MethodId = (typeof methods)[number]["id"];

const money = (value: number) => `${value.toLocaleString()}₮`;

function PaymentSuccess({
  isCash,
  onConfirmed,
  onFinish,
}: {
  isCash: boolean;
  onConfirmed: () => void;
  onFinish: () => void;
}) {
  const spin = useRef(new Animated.Value(0)).current;
  const flip = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const [showCheck, setShowCheck] = useState(false);
  const confirmed = useRef(onConfirmed);

  useEffect(() => {
    confirmed.current = onConfirmed;
  }, [onConfirmed]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 650,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    loop.start();

    const timeout = setTimeout(() => {
      loop.stop();

      Animated.timing(flip, {
        toValue: 1,
        duration: 320,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;

        setShowCheck(true);
        flip.setValue(-1);
        confirmed.current();
        void notify("Захиалга амжилттай", "Таны захиалгыг хүлээж авлаа.");

        Animated.parallel([
          Animated.spring(flip, {
            toValue: 0,
            friction: 6,
            useNativeDriver: true,
          }),
          Animated.timing(reveal, {
            toValue: 1,
            duration: 380,
            delay: 90,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start();
      });
    }, 1100);

    return () => {
      clearTimeout(timeout);
      loop.stop();
    };
  }, [spin, flip, reveal]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const rotateY = flip.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ["-90deg", "0deg", "90deg"],
  });

  return (
    <View style={styles.success}>
      <View style={styles.flipStage}>
        <Animated.View
          style={[
            styles.badge,
            showCheck && styles.badgeDone,
            { transform: [{ rotateY }] },
          ]}
        >
          {showCheck ? (
            <Text style={styles.successMark}>✓</Text>
          ) : (
            <Animated.View
              style={[styles.spinner, { transform: [{ rotate }] }]}
            />
          )}
        </Animated.View>
      </View>

      {showCheck ? (
        <Animated.View
          style={[
            styles.successCopy,
            {
              opacity: reveal,
              transform: [
                {
                  translateY: reveal.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.successTitle}>
            {isCash ? "Захиалга баталгаажлаа" : "Төлбөр амжилттай"}
          </Text>
          <Text style={styles.successText}>
            {isCash
              ? "Төлбөрөө хүргэлт дээр бэлнээр төлнө үү. Баярлалаа."
              : "Таны захиалгыг хүлээж авлаа. Баярлалаа."}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onFinish}
            style={({ pressed }) => [
              styles.payButton,
              styles.successButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.payText}>Нүүр хуудас</Text>
          </Pressable>
        </Animated.View>
      ) : (
        <Text style={styles.successText}>
          {isCash ? "Захиалга илгээж байна..." : "Төлбөр шалгаж байна..."}
        </Text>
      )}
    </View>
  );
}

export default function PaymentPage() {
  const router = useRouter();
  const { lines, total, completeCheckout } = useCheckout();
  const { orders, refresh: refreshOrders } = useOrders();
  const [method, setMethod] = useState<MethodId | null>(null);
  const [paid, setPaid] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // null/undefined: хэрэглэгч өөрчлөөгүй, өмнөх захиалгын утгыг хэрэглэнэ.
  const [typedPhone, setPhone] = useState<string | null>(null);
  const [typedAddress, setAddress] = useState<string | null>(null);
  const [pickedCoordinates, setCoordinates] = useState<
    Coordinates | null | undefined
  >(undefined);
  const [place, setPlace] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const last = orders?.find((order) => order.address !== null);
  const phone = typedPhone ?? last?.phone ?? "";
  const address = typedAddress ?? last?.address ?? "";
  // Хаягаа өөрчилбөл өмнөх захиалгын цэг шинэ хаягт таарахгүй.
  const lastCoordinates =
    last && address === last.address ? orderCoordinates(last) : null;
  const coordinates =
    pickedCoordinates === undefined ? lastCoordinates : pickedCoordinates;

  if (lines.length === 0 && !paid) {
    return <Redirect href="/" />;
  }

  const locate = async () => {
    setLocationError(null);
    setLocating(true);
    const result = await getCurrentCoordinates();

    if ("error" in result) {
      setLocationError(result.error);
    } else {
      const found = await findAddress(result.coordinates);
      setCoordinates(result.coordinates);
      setPlace(found);

      // Хэрэглэгчийн бичсэн болон өмнөх хаягийг дарж бичихгүй.
      if (found) {
        setAddress((typed) =>
          (typed ?? last?.address ?? "").trim() ? typed : found,
        );
      }
    }

    setLocating(false);
  };

  const removeLocation = () => {
    setCoordinates(null);
    setPlace(null);
    if (place && address === place) setAddress("");
  };

  const submit = async () => {
    if (!method || submitting || locating) return;

    const checked = checkDelivery({ phone, address, coordinates });

    if ("error" in checked) {
      setError(checked.error);
      return;
    }

    setError(null);
    setSubmitting(true);
    const failure = await placeOrder(
      lines,
      total,
      method,
      checked.delivery,
    );
    setSubmitting(false);

    if (failure) {
      setError(failure);
      return;
    }

    // Захиалга үүссэн даруйд сагсыг цэвэрлэнэ: дэлгэцээс ямар ч аргаар
    // гарсан дахин захиалагдахгүй.
    setPaid(true);
    completeCheckout();
    void refreshOrders();
  };

  const finish = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Буцах"
          onPress={() => {
            if (submitting || (paid && !confirmed)) return;

            if (paid) {
              finish();
              return;
            }

            router.back();
          }}
          style={styles.backButton}
        >
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Төлбөр төлөх</Text>
        <View style={styles.backButton} />
      </View>

      {paid ? (
        <PaymentSuccess
          isCash={method === "cash"}
          onConfirmed={() => setConfirmed(true)}
          onFinish={finish}
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "web" ? undefined : "padding"}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.card}>
              {lines.map((line) => (
                <View key={line.id} style={styles.line}>
                  <Text style={styles.lineName}>
                    {line.name} × {line.quantity}
                  </Text>
                  <Text style={styles.linePrice}>
                    {money(line.price * line.quantity)}
                  </Text>
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.line}>
                <Text style={styles.totalLabel}>Нийт</Text>
                <Text style={styles.totalValue}>{money(total)}</Text>
              </View>
            </View>

            <Text style={styles.section}>Хүргэлт</Text>

            <View style={styles.delivery}>
              <View style={styles.field}>
                <Text style={styles.label}>Утасны дугаар</Text>
                <TextInput
                  accessibilityLabel="Утасны дугаар"
                  autoComplete="tel"
                  editable={!submitting}
                  inputMode="tel"
                  maxLength={16}
                  onChangeText={setPhone}
                  placeholder="99112233"
                  placeholderTextColor="#9094A3"
                  style={styles.input}
                  textContentType="telephoneNumber"
                  value={phone}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Хаяг</Text>
                <TextInput
                  accessibilityLabel="Хаяг"
                  editable={!submitting}
                  maxLength={300}
                  multiline
                  onChangeText={setAddress}
                  placeholder="Дүүрэг, хороо, байр, орц, давхар, тоот"
                  placeholderTextColor="#9094A3"
                  style={[styles.input, styles.addressInput]}
                  value={address}
                />
              </View>

              {coordinates ? (
                <View style={styles.location}>
                  <View style={styles.methodText}>
                    <Text style={styles.methodTitle}>
                      ✓ Байршил хавсаргасан
                    </Text>
                    {pickedCoordinates && (
                      <Text style={styles.methodDetail}>
                        {place
                          ? `${place} (© OpenStreetMap)`
                          : "Хаягийн нэр олдсонгүй, дээр бичнэ үү"}
                      </Text>
                    )}
                    {place && (
                      <Text style={styles.methodDetail}>
                        Байр, орц, давхар, тоотоо хаягтаа нэмж бичээрэй
                      </Text>
                    )}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Байршлыг хасах"
                    disabled={submitting}
                    hitSlop={12}
                    onPress={removeLocation}
                  >
                    <Text style={styles.locationAction}>Хасах</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={locating || submitting}
                  onPress={locate}
                  style={({ pressed }) => [
                    styles.locationButton,
                    (pressed || locating) && styles.pressed,
                  ]}
                >
                  <Text style={styles.methodTitle}>
                    {locating
                      ? "Байршил тогтоож байна..."
                      : "Одоогийн байршлаа хавсаргах"}
                  </Text>
                  <Text style={styles.methodDetail}>
                    Заавал биш. Хүргэгчид олоход амар болно
                  </Text>
                </Pressable>
              )}

              {locationError && !coordinates && (
                <Text
                  style={styles.locationError}
                  accessibilityLiveRegion="polite"
                >
                  {locationError}
                </Text>
              )}
            </View>

            <Text style={styles.section}>Төлбөрийн хэлбэр</Text>

            <View style={styles.methods}>
              {methods.map((item) => {
                const selected = method === item.id;

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setMethod(item.id)}
                    style={[styles.method, selected && styles.methodSelected]}
                  >
                    <View
                      style={[styles.radio, selected && styles.radioSelected]}
                    >
                      {selected && <View style={styles.radioDot} />}
                    </View>
                    <View style={styles.methodText}>
                      <Text style={styles.methodTitle}>{item.title}</Text>
                      <Text style={styles.methodDetail}>{item.detail}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {error && (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={method === null || submitting || locating}
              onPress={submit}
              style={({ pressed }) => [
                styles.payButton,
                (method === null || submitting || locating) &&
                  styles.payDisabled,
                pressed && method !== null && styles.pressed,
              ]}
            >
              <Text style={styles.payText}>
                {method === "cash" ? "Захиалах" : "Төлөх"} · {money(total)}
              </Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#24262F",
  },
  flex: {
    flex: 1,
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
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: "#32353F",
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  lineName: {
    flex: 1,
    color: "#E3E4EB",
    fontSize: 14,
  },
  linePrice: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  totalLabel: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  totalValue: {
    color: "#FF7668",
    fontSize: 18,
    fontWeight: "700",
  },
  section: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
    marginTop: 28,
    marginBottom: 14,
  },
  delivery: {
    gap: 14,
  },
  field: {
    gap: 8,
  },
  label: {
    color: "#E3E4EB",
    fontSize: 13,
  },
  input: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#1E2028",
    color: "#FFFFFF",
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  addressInput: {
    minHeight: 84,
    textAlignVertical: "top",
  },
  locationButton: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FF7668",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 3,
  },
  location: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#32353F",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  locationAction: {
    color: "#FF7668",
    fontSize: 14,
    fontWeight: "600",
  },
  locationError: {
    color: "#FF9A8F",
    fontSize: 13,
    lineHeight: 19,
  },
  methods: {
    gap: 10,
  },
  method: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#32353F",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  methodSelected: {
    borderColor: "#FF7668",
    backgroundColor: "#443333",
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#9094A3",
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: {
    borderColor: "#FF7668",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FF7668",
  },
  methodText: {
    flex: 1,
    gap: 3,
  },
  methodTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  methodDetail: {
    color: "#9094A3",
    fontSize: 12,
  },
  error: {
    color: "#FF9A8F",
    fontSize: 13,
    marginTop: 16,
  },
  payButton: {
    marginTop: 28,
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: "#FF7668",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  payDisabled: {
    opacity: 0.45,
  },
  payText: {
    color: "#24262F",
    fontSize: 16,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
  success: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  flipStage: {
    width: 72,
    height: 72,
    marginBottom: 20,
    transform: [{ perspective: 800 }],
  },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeDone: {
    backgroundColor: "#FF7668",
  },
  spinner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: "rgba(255,118,104,0.22)",
    borderTopColor: "#FF7668",
  },
  successMark: {
    color: "#24262F",
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 40,
  },
  successCopy: {
    width: "100%",
    alignItems: "center",
  },
  successButton: {
    alignSelf: "stretch",
  },
  successTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  successText: {
    color: "#9094A3",
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 8,
  },
});
