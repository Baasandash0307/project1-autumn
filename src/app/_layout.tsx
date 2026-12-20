import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { AuthProvider, useAuth } from '@/context/auth';
import { CheckoutProvider } from '@/context/checkout';
import { OrdersProvider } from '@/context/orders';
import { ensureNotificationPermission } from '@/lib/notifications';
import '@/global.css';

SplashScreen.preventAutoHideAsync();

// Admin зөвхөн dashboard харна: хэрэглэгчийн аль ч дэлгэцээс /admin руу шилжүүлнэ.
function AdminGate() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const isOutside = useSegments()[0] !== 'admin';

  useEffect(() => {
    if (!isAdmin || !isOutside) return;

    // Буцах үйлдлээр хэрэглэгчийн дэлгэц рүү орохгүйн тулд түүхийг цэвэрлэнэ.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/admin');
  }, [isAdmin, isOutside, router]);

  return null;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    EduQLDHand: require('../../assets/fonts/EduQLDHand-VariableFont_wght.ttf'),
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
      void ensureNotificationPermission();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <GluestackUIProvider mode="system">
      <AuthProvider>
        <OrdersProvider>
          <CheckoutProvider>
            <Stack screenOptions={{ headerShown: false }} />
            <AdminGate />
          </CheckoutProvider>
        </OrdersProvider>
      </AuthProvider>
    </GluestackUIProvider>
  );
}
