import type { MatchDetail, ScorecardResponse } from '@acc/types';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  TabbedInningsScorecard,
  useScorecardResolvers,
  defaultInningsTabIndex,
  INNINGS_TAB_COUNT,
} from '@acc/scoring-ui';
import { MatchTossSummaryLine } from '../../../src/components/match/MatchTossSummaryLine';
import { ScorecardHeader } from '../../../src/components/match/ScorecardHeader';
import { Text, FIELD_ORANGE } from '@acc/ui';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { ApiRequestError, getMatch, getScorecard } from '@acc/api-client';
import { useMatchScreenNavigation } from '../../../src/lib/match-screen-navigation';
import { freshestScorecard, useLiveScore } from '@acc/api-client';

/** Read-only live / completed innings scorecard for all users (spec §28). */
export default function LiveViewScreen(): React.ReactElement {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { backFromMatchScreen } = useMatchScreenNavigation();

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [seed, setSeed] = useState<ScorecardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inningsIndex, setInningsIndex] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!matchId) return;
      try {
        const [m, card] = await Promise.all([
          getMatch(matchId).catch(() => null),
          getScorecard(matchId),
        ]);
        if (!active) return;
        setMatch(m);
        setSeed(card);
        setInningsIndex(defaultInningsTabIndex(card));
        setError(null);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiRequestError ? err.message : 'Could not load the scorecard.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [matchId]);

  const { state, status } = useLiveScore(matchId, seed);
  const { nameOf, teamNameOf, battingTeamLabel } = useScorecardResolvers(
    freshestScorecard(state, seed) ?? seed,
    match,
  );

  useEffect(() => {
    if (!state) {
      return;
    }
    setInningsIndex((prev) => {
      if (prev < 0 || prev >= INNINGS_TAB_COUNT) {
        return defaultInningsTabIndex(state);
      }
      return prev;
    });
  }, [state?.innings.length, state?.version]);

  const isLive = match?.state === 'LIVE' || match?.state === 'RAIN_INTERRUPTED';
  const card = freshestScorecard(state, seed);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={FIELD_ORANGE} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader compact onBack={() => backFromMatchScreen(match?.tournamentId)} />

      <ScrollView contentContainerClassName="gap-4 px-4 pb-8">
        <ScorecardHeader match={match} matchId={matchId} />

        <MatchTossSummaryLine match={match} />

        {status === 'offline' && isLive ? (
          <Text className="font-sans text-sm text-on-surface-variant">
            Live updates disconnected. Showing the last known score.
          </Text>
        ) : null}

        {error && !state ? (
          <Text className="font-sans text-sm text-on-surface-variant">{error}</Text>
        ) : null}

        {card ? (
          <TabbedInningsScorecard
            card={card}
            match={match}
            nameOf={nameOf}
            teamNameOf={teamNameOf}
            battingTeamLabel={battingTeamLabel}
            inningsIndex={inningsIndex}
            onInningsIndexChange={setInningsIndex}
            isMatchLive={isLive}
            matchOversPerInnings={match?.oversPerInnings ?? null}
          />
        ) : (
          <Text className="font-sans text-sm text-on-surface-variant">
            Waiting for the innings to start.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
