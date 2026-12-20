import { EmptyState } from '@acc/ui';
import { Redirect, usePathname, useRouter } from 'expo-router';
import { View } from 'react-native';

import { useAuth } from '../src/lib/auth-context';
import { cockpitHomeRoute } from '../src/lib/cockpit-environment';
import { isLegacyMobilePath } from '../src/lib/legacy-paths';

/** Old mobile-web paths go home (or to login); anything else shows "not found". */
export default function NotFoundScreen(): React.ReactElement | null {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useAuth();

  if (isLegacyMobilePath(pathname)) {
    if (status === 'loading') return null;
    return <Redirect href={status === 'authenticated' ? cockpitHomeRoute() : '/login'} />;
  }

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
