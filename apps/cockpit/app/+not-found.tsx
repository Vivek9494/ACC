import { EmptyState } from '@acc/ui';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/** Unknown path; "/" redirects to login or the signed-in home. */
export default function NotFoundScreen(): React.ReactElement {
  const router = useRouter();
  return (
    <View className="flex-1 justify-center bg-background px-6">
      <EmptyState
        title="Page not found"
        description="This link doesn’t match a page in the cockpit."
        actionLabel="Go to Home"
        onAction={() => router.replace('/')}
      />
    </View>
  );
}
