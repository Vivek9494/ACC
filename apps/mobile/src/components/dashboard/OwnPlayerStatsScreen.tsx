import { BallType, type OwnPlayerStatsView } from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiRequestError, getOwnPlayerStats } from '@acc/api-client';
import { PlayerMomStatsCard } from '../stats/PlayerMomStatsCard';
import { StatsProfileHeader } from '../stats/StatsProfileHeader';
import { PlayerCareerStatsContent } from '../tournament/player-profile/PlayerCareerStatsContent';
import { FIELD_ORANGE, Text } from '@acc/ui';
import { BallTypeSwitch } from '../ui/BallTypeSwitch';
import { ScreenHeader } from '../ui/ScreenHeader';

function emptyStatsMessage(ballType: typeof BallType.Leather | typeof BallType.Tennis): string {
  return ballType === BallType.Leather ? 'No Leather stats yet' : 'No Tennis stats yet';
}

export interface OwnPlayerStatsScreenProps {
  /** Another player's stats; omit for the logged-in user's Stats tab. */
  loadStats?: (ballType: BallType) => Promise<OwnPlayerStatsView>;
  initialBallType?: typeof BallType.Leather | typeof BallType.Tennis;
}

/** Stats tab — logged-in player's overall career stats (reuses tournament profile components). */
export function OwnPlayerStatsScreen({
  loadStats,
  initialBallType = BallType.Leather,
}: OwnPlayerStatsScreenProps = {}): React.ReactElement {
  const router = useRouter();
  const isOwn = loadStats === undefined;
  const [ballType, setBallType] = useState<typeof BallType.Leather | typeof BallType.Tennis>(
    initialBallType,
  );
  const [stats, setStats] = useState<OwnPlayerStatsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    (loadStats ?? getOwnPlayerStats)(ballType)
      .then((data) => {
        setStats(data);
        if (data.hasLeatherParticipation === false && ballType === BallType.Leather) {
          setBallType(BallType.Tennis);
        }
      })
      .catch((err: unknown) => {
        setStats(null);
        setError(
          err instanceof ApiRequestError
            ? err.message
            : isOwn
              ? 'Could not load your stats.'
              : 'Could not load player stats.',
        );
      })
      .finally(() => setLoading(false));
  }, [ballType, isOwn, loadStats]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const showBallTypeSwitch = stats?.hasLeatherParticipation !== false;
  const openMomMatches = isOwn
    ? () => router.push(`/stats/man-of-the-match?ballType=${encodeURIComponent(ballType)}`)
    : undefined;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {isOwn ? (
        <ScreenHeader showBack={false} title="My Stats" titlePlacement="inline" />
      ) : (
        <ScreenHeader onBack={() => router.back()} title="Player Stats" />
      )}
      <ScrollView className="flex-1" contentContainerClassName="px-4 pb-10 pt-2">
        {stats ? (
          <StatsProfileHeader
            firstName={stats.firstName}
            lastName={stats.lastName}
            profilePhotoUrl={stats.profilePhotoUrl}
          />
        ) : null}

        <View style={stats ? styles.belowProfile : undefined} className="gap-2">
          {showBallTypeSwitch ? (
            <View className="items-end">
              <BallTypeSwitch value={ballType} onChange={setBallType} />
            </View>
          ) : null}

          {loading ? (
            <View className="items-center py-12">
              <ActivityIndicator color={FIELD_ORANGE} />
            </View>
          ) : null}

          {!loading && error ? (
            <Text className="font-sans text-sm text-primary">{error}</Text>
          ) : null}

          {!loading && stats && stats.career.matches === 0 ? (
            <View className="rounded-control border border-outline-variant bg-surface px-4 py-8">
              <Text className="text-center font-sans text-base text-text-muted">
                {emptyStatsMessage(ballType)}
              </Text>
            </View>
          ) : null}

          {!loading && stats && stats.career.matches === 0 ? (
            <View>
              <PlayerMomStatsCard summary={stats.manOfTheMatch} onPress={openMomMatches} />
            </View>
          ) : null}

          {!loading && stats && stats.career.matches > 0 ? (
            <View>
              <PlayerCareerStatsContent
                ballTypeLabel={stats.ballTypeLabel}
                career={stats.career}
                byYear={stats.byYear}
                byTournament={stats.byTournament}
                showStumpingsCard={stats.showStumpingsCard}
                hideBallTypeLabel
                elevatedStatCards
                afterStatsGrid={
                  <PlayerMomStatsCard summary={stats.manOfTheMatch} onPress={openMomMatches} />
                }
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  /** Tight gap under the name before the ball-type switch / stats content. */
  belowProfile: {
    marginTop: 8,
  },
});
