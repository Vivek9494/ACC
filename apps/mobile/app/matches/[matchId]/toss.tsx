import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';

/**
 * Legacy `/matches/[matchId]/toss` route — Record Toss page removed.
 * Redirect to Match Detail; toss is captured from Start Match → MatchSetupDialog.
 */
export default function TossRouteRedirect(): React.ReactElement {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();

  useEffect(() => {
    if (!matchId) {
      router.replace('/');
      return;
    }
    router.replace(`/matches/${matchId}`);
  }, [matchId, router]);

  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-background">
      <View>
        <ActivityIndicator color={FIELD_ORANGE} />
      </View>
    </SafeAreaView>
  );
}
