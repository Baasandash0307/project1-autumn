import * as Location from "expo-location";
import { Platform } from "react-native";

export type Coordinates = { latitude: number; longitude: number };

const TIMEOUT_MS = 15_000;
const ADDRESS_TIMEOUT_MS = 6_000;

const failure =
  "Байршил тогтоож чадсангүй. Дахин оролдох эсвэл хаягаа бичээд үргэлжлүүлнэ үү.";

/** Байршлыг зөвхөн хэрэглэгч товч дарахад нэг удаа авна. */
export async function getCurrentCoordinates(): Promise<
  { coordinates: Coordinates } | { error: string }
> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();

    if (!granted) {
      return {
        error:
          "Байршлын зөвшөөрөл өгөөгүй байна. Тохиргооноос зөвшөөрөх эсвэл хаягаа бичээд үргэлжлүүлнэ үү.",
      };
    }

    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
      }),
    ]);

    const { latitude, longitude } = position.coords;
    return { coordinates: { latitude, longitude } };
  } catch {
    return { error: failure };
  } finally {
    clearTimeout(timer);
  }
}

const knownAddresses = new Map<string, string>();

/**
 * Цэгийн хаягийг OpenStreetMap-аас авна, олдохгүй бол null.
 * Apple-ийн өгөгдөл Улаанбаатарт бараг хоосон тул ашиглаагүй.
 * Нийтийн серверийн дүрэм: апп бүхэлдээ секундэд 1 хүсэлт, зөвхөн хэрэглэгч
 * товч дарахад, "© OpenStreetMap" бичигтэй.
 * https://operations.osmfoundation.org/policies/nominatim/
 */
export async function findAddress({
  latitude,
  longitude,
}: Coordinates): Promise<string | null> {
  // 5 орон: ойролцоогоор 1 метр.
  const point = `lat=${latitude.toFixed(5)}&lon=${longitude.toFixed(5)}`;
  const known = knownAddresses.get(point);
  if (known) return known;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ADDRESS_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=mn&${point}`,
      {
        signal: controller.signal,
        // Хөтөч User-Agent-ийг солиулдаггүй, оронд нь Referer илгээнэ.
        headers:
          Platform.OS === "web"
            ? undefined
            : { "User-Agent": "burger-ordering-app/1.0" },
      },
    );
    if (!response.ok) return null;

    const { address } = (await response.json()) as {
      address?: Record<string, string | undefined>;
    };
    if (!address) return null;

    const parts = [
      address.city_district ?? address.city ?? address.state,
      address.suburb,
      address.neighbourhood,
      address.road,
      address.building,
      address.house_number,
    ].filter(Boolean);
    const text = [...new Set(parts)].join(", ");
    if (!text) return null;

    knownAddresses.set(point, text);
    return text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const mapUrl = ({ latitude, longitude }: Coordinates) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
