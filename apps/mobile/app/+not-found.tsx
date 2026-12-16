import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '../src/components/ui/EmptyState';
import { useAuth } from '../src/lib/auth-context';
import { homeRouteForUser } from '../src/lib/home-route';

/** App-styled fallback when expo-router cannot match a path (incl. bare `acc:///`). */
export default function NotFoundScreen(): React.ReactElement {
  const router = useRouter();
  const { status, user } = useAuth();

  function goHome(): void {
    if (status === 'authenticated') {
      router.replace(homeRouteForUser(user));
      return;
    }
    if (status === 'unauthenticated') {
      router.replace('/');
      return;
    }
    router.replace('/');
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-1 justify-center px-6">
        <EmptyState
          title="Page not found"
          description="This link doesn’t match a screen in the app."
          actionLabel="Go to Home"
          onAction={goHome}
        />
      </View>
    </SafeAreaView>
  );
}
