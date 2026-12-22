import { BallType } from '@acc/types';
import { getRegisteredPlayerStats } from '@acc/api-client';
import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { OwnPlayerStatsScreen } from '../../../../../src/components/dashboard/OwnPlayerStatsScreen';

/** Registered Players → View full profile: a registrant's career stats. */
export default function RegisteredPlayerStatsScreen(): React.ReactElement {
  const { id: tournamentId, userId } = useLocalSearchParams<{ id: string; userId: string }>();
  const loadStats = useCallback(
    (ballType: BallType) => getRegisteredPlayerStats(tournamentId, userId, ballType),
    [tournamentId, userId],
  );

  return <OwnPlayerStatsScreen loadStats={loadStats} initialBallType={BallType.Tennis} />;
}
