import '../global.css';
// Configure shared API client before AuthProvider / any fetch or socket import.
import '../src/lib/configure-api-client';

import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { buildNavTheme, colors } from '@/theme/colors';

import { AuthProvider, useAuth } from '../src/lib/auth-context';
import { GuestProvinceProvider } from '../src/lib/guest-province-context';
import { GlobalAttendanceMonitor } from '../src/components/attendance/GlobalAttendanceMonitor';
import { hasAscObsBridge } from '../src/lib/asc-broadcast-bridge';
import { ConfirmSheetProvider } from '../src/components/ui/ConfirmSheetProvider';
import { AppToastHost } from '../src/lib/app-toast';
import { homeRouteForUser } from '../src/lib/home-route';
// Geofence attendance: registers the background task at startup (see match-geofence-task.ts).
import '../src/geofence/match-geofence-task';
// Show FCM / remote pushes as banners while the app is foregrounded.
import '../src/lib/push-notifications';

void SplashScreen.preventAutoHideAsync();

const AUTH_ROUTES = new Set([
  undefined,
  'index',
  'login',
  'signup',
  'forgot-password',
  'enter-otp',
  'reset-password',
  'guest',
]);

/** Routes an unauthenticated guest may browse read-only (spec §2). */
function isGuestAccessibleRoute(segments: readonly string[]): boolean {
  const [root, second, third] = segments;
  if (root === 'guest') {
    return true;
  }
  if (root === 'matches' && third === 'live') {
    return true;
  }
  if (root === 'matches' && third === 'scorecard') {
    return true;
  }
  if (root === 'tournaments' && second && second !== 'new') {
    return true;
  }
  return false;
}

/** Redirects between the auth screens and the app based on session state. */
function RootNavigator(): React.ReactElement {
  const { status, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') {
      return;
    }
    const onAuthRoute = AUTH_ROUTES.has(segments[0]);
    const guestRoute = isGuestAccessibleRoute(segments);
    const onForcedPasswordRoute = segments[0] === 'forced-password-change';

    if (status === 'authenticated' && user?.mustChangePassword && !onForcedPasswordRoute) {
      router.replace('/forced-password-change');
      return;
    }
    if (status === 'authenticated' && onAuthRoute) {
      // Electron BrowserView: return to ASC Broadcast match entry; web → role home.
      if (
        hasAscObsBridge() &&
        typeof window.ascBroadcast?.returnToBroadcastHome === 'function'
      ) {
        window.ascBroadcast.returnToBroadcastHome();
        return;
      }
      router.replace(homeRouteForUser(user));
    } else if (status === 'unauthenticated' && !onAuthRoute && !guestRoute) {
      router.replace('/login');
    }
  }, [status, user, segments, router]);

  return (
    <>
      <GlobalAttendanceMonitor />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="enter-otp" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="forced-password-change" />
      <Stack.Screen name="broadcast-home" />
      <Stack.Screen name="change-password" />
      <Stack.Screen name="edit-profile" />
      <Stack.Screen name="guest" options={{ headerShown: false }} />
      <Stack.Screen name="home" />
      <Stack.Screen name="tournaments/index" />
      <Stack.Screen name="tournaments/new" />
      <Stack.Screen name="tournaments/[id]/edit" />
      <Stack.Screen name="tournaments/[id]" />
      <Stack.Screen name="tournaments/[id]/upload-video" />
      <Stack.Screen name="tournaments/[id]/schedule-matches" />
      <Stack.Screen name="tournaments/[id]/schedule/round-robin" />
      <Stack.Screen name="tournaments/[id]/schedule/groups-knockout" />
      <Stack.Screen name="tournaments/[id]/schedule/manual" />
      <Stack.Screen name="tournaments/[id]/add-team" />
      <Stack.Screen name="tournaments/[id]/create-group" />
      <Stack.Screen name="tournaments/[id]/match-setup" />
      <Stack.Screen name="tournaments/[id]/teams/[teamId]" />
      <Stack.Screen name="tournaments/[id]/teams/[teamId]/add-players" />
      <Stack.Screen name="tournaments/[id]/teams/[teamId]/edit" />
      <Stack.Screen name="tournaments/[id]/players/[userId]" />
      <Stack.Screen name="registrations/[tournamentId]/index" />
      <Stack.Screen name="registrations/[tournamentId]/register" />
      <Stack.Screen name="registrations/[tournamentId]/late-register" />
      <Stack.Screen name="registrations/[tournamentId]/ratings-review" />
      <Stack.Screen name="registrations/[tournamentId]/queue" />
      <Stack.Screen name="registrations/[tournamentId]/players" />
      <Stack.Screen name="matches/new" />
      <Stack.Screen name="matches/[matchId]/index" />
      <Stack.Screen name="matches/[matchId]/playing-xi" />
      <Stack.Screen name="matches/[matchId]/confirm-playing-xi" />
      <Stack.Screen name="matches/[matchId]/toss" />
      <Stack.Screen name="matches/[matchId]/score" />
      <Stack.Screen name="matches/[matchId]/live" />
      <Stack.Screen name="matches/[matchId]/scorecard" />
      <Stack.Screen name="matches/[matchId]/man-of-the-match" />
      <Stack.Screen name="matches/[matchId]/punch-time" />
      <Stack.Screen name="participation-polls/[pollId]/results" />
      <Stack.Screen name="participation-polls/[pollId]/playing-xi" />
      <Stack.Screen name="participation-polls/[pollId]/confirmed-players" />
      <Stack.Screen name="geofence-poc" />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
      <Stack.Screen name="club-manager" options={{ headerShown: false }} />
      <Stack.Screen name="captain" options={{ headerShown: false }} />
      <Stack.Screen name="center-sevak" options={{ headerShown: false }} />
      <Stack.Screen name="stats/man-of-the-match" />
    </Stack>
    </>
  );
}

export default function RootLayout(): React.ReactElement | null {
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider style={{ flex: 1, backgroundColor: colors.background }}>
        <BottomSheetModalProvider>
          <ConfirmSheetProvider>
            <ThemeProvider value={buildNavTheme()}>
              <StatusBar style="dark" backgroundColor={colors.background} />
              <AuthProvider>
                <GuestProvinceProvider>
                  <RootNavigator />
                  <AppToastHost />
                </GuestProvinceProvider>
              </AuthProvider>
            </ThemeProvider>
          </ConfirmSheetProvider>
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
