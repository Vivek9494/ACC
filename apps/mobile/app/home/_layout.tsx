import { Redirect, Stack } from 'expo-router';

import { useAuth } from '../../src/lib/auth-context';
import { homeRouteForUser } from '../../src/lib/home-route';

/** Plain Player dashboard — redirects users with role-specific dashboards elsewhere. */
export default function HomeLayout(): React.ReactElement {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/login" />;
  }

  const dest = homeRouteForUser(user);
  if (dest !== '/home') {
    return <Redirect href={dest} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="birthdays" />
    </Stack>
  );
}
