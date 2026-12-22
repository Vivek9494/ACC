import type { MatchDetail } from '@acc/types';
import { View } from 'react-native';

import { Button, StatusPill, Text } from '@acc/ui';
import { useAuth } from '../../lib/auth-context';
import { useMatchScreenNavigation } from '../../lib/match-screen-navigation';

/** Compact Details CTA beside the match title — same 32px height as the Live pill. */
const DETAILS_BUTTON_STYLE = { height: 32, minHeight: 32, paddingHorizontal: 12, paddingVertical: 6 };

/** Scorecard title row (live + completed): "<A> vs <B>" | Live pill | Details. */
export function ScorecardHeader({
  match,
  matchId,
}: {
  match: MatchDetail | null;
  matchId: string | undefined;
}): React.ReactElement {
  const { status } = useAuth();
  const { goToMatchScreen } = useMatchScreenNavigation();
  const isGuest = status !== 'authenticated';
  const isLive = match?.state === 'LIVE' || match?.state === 'RAIN_INTERRUPTED';

  return (
    <View className="flex-row items-center justify-between">
      <Text className="mr-3 flex-1 shrink font-sans-bold text-lg text-on-surface" numberOfLines={2}>
        {match
          ? `${match.homeTeamName ?? 'TBD'} vs ${match.awayTeamName ?? match.externalOpponentName ?? 'TBD'}`
          : 'Match scorecard'}
      </Text>
      <View className="shrink-0 flex-row items-center gap-2">
        {isLive ? <StatusPill variant="live" label="Live" /> : null}
        {matchId && !isGuest ? (
          <Button
            label="Details"
            variant="tertiary"
            style={DETAILS_BUTTON_STYLE}
            onPress={() => goToMatchScreen(matchId, 'details')}
          />
        ) : null}
      </View>
    </View>
  );
}
