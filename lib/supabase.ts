import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const NOT_CONFIGURED =
  "Supabase тохируулаагүй байна. .env.local файлаа шалгана уу.";

// Тохируулаагүй үед null: нүүр хуудас жишээ өгөгдлөөр ажиллана.
export const supabase: SupabaseClient | null =
  url && publishableKey
    ? createClient(url, publishableKey, {
        auth: {
          // Web дээр Supabase өөрөө localStorage ашиглана.
          ...(Platform.OS === "web" ? {} : { storage: AsyncStorage }),
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

if (supabase && Platform.OS !== "web") {
  const { auth } = supabase;

  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void auth.startAutoRefresh();
    } else {
      void auth.stopAutoRefresh();
    }
  });
}
