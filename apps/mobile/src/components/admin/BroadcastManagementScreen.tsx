import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminBroadcastSection } from './AdminBroadcastSection';
import { BroadcastHistoryList } from './BroadcastHistoryList';
import { KeyboardAwareFormScrollView } from '../ui/KeyboardAwareFormScrollView';
import { ScreenHeader } from '../ui/ScreenHeader';

const BROADCAST_INFO_MESSAGE =
  "Shown at the top of every signed-in user's home dashboard for 24 hours. Posting a new message replaces the current active banner.";

/** Admin / Club Manager — post broadcasts and browse history. */
export function BroadcastManagementScreen(): React.ReactElement {
  const router = useRouter();
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <ScreenHeader
        title="Broadcast Message"
        onBack={() => router.back()}
        onTitleInfoPress={() => Alert.alert('Broadcast Message', BROADCAST_INFO_MESSAGE)}
        titleInfoAccessibilityLabel="About Broadcast Message"
      />
      <KeyboardAwareFormScrollView
        className="flex-1"
        contentContainerClassName="flex-grow"
        extraBottomPadding={48}
        keyboardVerticalOffset={0}
      >
        <View className="border-b border-outline-variant/60 px-4 pb-4 pt-2">
          <AdminBroadcastSection onPosted={() => setHistoryRefreshKey((key) => key + 1)} />
        </View>
        <BroadcastHistoryList refreshKey={historyRefreshKey} />
      </KeyboardAwareFormScrollView>
    </SafeAreaView>
  );
}
