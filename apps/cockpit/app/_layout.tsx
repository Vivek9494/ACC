import '../global.css';
// Configure the shared API client before AuthProvider / any fetch or socket import.
import '../src/lib/configure-api-client';

import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@acc/theme';

import { ConfirmSheetProvider } from '../src/components/ui/ConfirmSheetProvider';
import { AuthProvider, useAuth } from '../src/lib/auth-context';
import { cockpitHomeRoute } from '../src/lib/cockpit-environment';

/** Pages a signed-out user may stay on; signed-in users are sent home from them. */
const SIGNED_OUT_PAGES = new Set(['login', 'forgot-password', 'enter-otp', 'reset-password']);

/** Signed out → /login; forced change → /change-password; signed in on an auth page → home. */
function RootNavigator(): React.ReactElement | null {
  const { status, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  // Widened: the typed segments omit '+not-found'.
  const first: string | undefined = segments[0];

  useEffect(() => {
    if (status === 'loading' || first === '+not-found') return;
    if (status === 'unauthenticated') {
      if (first === undefined || !SIGNED_OUT_PAGES.has(first)) router.replace('/login');
      return;
    }
    if (user?.mustChangePassword) {
      if (first !== 'change-password') router.replace('/change-password');
      return;
    }
    if ((first !== undefined && SIGNED_OUT_PAGES.has(first)) || first === 'change-password') {
      router.replace(cockpitHomeRoute());
    }
  }, [status, user?.mustChangePassword, first, router]);

  if (status === 'loading') return null;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}

export default function RootLayout(): React.ReactElement | null {
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ConfirmSheetProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ConfirmSheetProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
