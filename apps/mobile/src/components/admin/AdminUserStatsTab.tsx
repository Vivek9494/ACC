import { BallType, type AdminUserPlayerStatsView } from '@acc/types';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { PlayerCareerStatsContent } from '../tournament/player-profile/PlayerCareerStatsContent';
import { BallTypeSwitch } from '../ui/BallTypeSwitch';
import {
  EMPTY_PLAYERS_SMALL_ILLUSTRATION,
  EmptyState,
} from '../ui/EmptyState';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { Text } from '../ui/Text';
import { ApiRequestError, getAdminUserStats } from '@acc/api-client';

export interface AdminUserStatsTabProps {
  userId: string;
}

function emptyStatsMessage(ballType: typeof BallType.Leather | typeof BallType.Tennis): string {
  return ballType === BallType.Leather ? 'No Leather stats' : 'No Tennis stats';
}

/** Stats tab for admin user detail — same ball switch as My Stats + career stats. */
export function AdminUserStatsTab({ userId }: AdminUserStatsTabProps): React.ReactElement {
  const [ballType, setBallType] = useState<typeof BallType.Leather | typeof BallType.Tennis>(
    BallType.Leather,
  );
  const [stats, setStats] = useState<AdminUserPlayerStatsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getAdminUserStats(userId, ballType)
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
            : 'Could not load player stats.',
        );
      })
      .finally(() => setLoading(false));
  }, [ballType, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const showBallTypeSwitch = stats?.hasLeatherParticipation !== false;

  return (
    <View className="gap-2">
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
        <EmptyState
          size="compact"
          image={EMPTY_PLAYERS_SMALL_ILLUSTRATION}
          title={emptyStatsMessage(ballType)}
        />
      ) : null}

      {!loading && stats && stats.career.matches > 0 ? (
        <PlayerCareerStatsContent
          ballTypeLabel={stats.ballTypeLabel}
          career={stats.career}
          byYear={stats.byYear}
          byTournament={stats.byTournament}
          showStumpingsCard={stats.showStumpingsCard}
          hideBallTypeLabel
        />
      ) : null}
    </View>
  );
}
