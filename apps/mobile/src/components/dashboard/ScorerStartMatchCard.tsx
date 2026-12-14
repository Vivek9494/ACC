import {
  isScorerMatchResumable,
  scorerStartMatchDisabledHint,
  type ScorerStartableMatch,
} from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/colors';
import { TYPE } from '@/theme/typography';

import { Button } from '../ui/Button';
import { MarqueeText } from '../ui/MarqueeText';
import { TeamAvatar } from '../ui/TeamAvatar';
import { Text } from '../ui/Text';
import { INPUT_SHADOW_STYLE } from '../ui/fieldStyles';

/** Shared match card chrome for scorer Start Match and captain Assign/Switch Scorer. */
export type MatchDayDashboardCardMatch = Pick<
  ScorerStartableMatch,
  'matchId' | 'dateTimeLine' | 'tournamentName' | 'teamA' | 'teamB'
>;

export interface ScorerStartMatchCardProps {
  match: ScorerStartableMatch;
  onStartPress: () => void;
  /** Defaults to "Start Match". */
  buttonLabel?: string;
}

/** Dashboard card for an assigned per-match Scorer on match day (§11.1). */
export function ScorerStartMatchCard({
  match,
  onStartPress,
  buttonLabel = 'Start Match',
}: ScorerStartMatchCardProps): React.ReactElement {
  const resumable = isScorerMatchResumable(match.state, match.hasScoringSession);
  // LIVE / rain must stay tappable (same as Match Details Continue Scoring).
  const startFlow = match.bothTeamsFinalized && !resumable;
  const startDisabled = startFlow && !match.canStartMatch;
  const timeHint =
    startDisabled && match.startMatchBlockedReason === 'TOO_EARLY'
      ? scorerStartMatchDisabledHint(match.startMatchBlockedReason, match.startAllowedAtLine)
      : null;

  return (
    <View
      className="rounded-control border border-outline-variant bg-surface p-5"
      style={INPUT_SHADOW_STYLE}
    >
      <Text className="font-sans-semibold text-xs uppercase tracking-wider text-on-surface-variant">
        {match.dateTimeLine}
      </Text>
      <Text className="mt-1 font-sans-semibold text-xs uppercase tracking-wider text-on-surface-variant">
        {match.tournamentName}
      </Text>

      <View className="my-6 flex-row items-center">
        <View className="min-w-0 flex-1 items-center gap-2 px-2">
          <TeamAvatar name={match.teamA.name} logoUrl={match.teamA.logoUrl} />
          <MarqueeText
            text={match.teamA.name}
            align="center"
            style={styles.teamName}
            containerStyle={styles.teamNameShell}
          />
        </View>
        <Text className="shrink-0 px-2 font-sans-bold text-base text-primary">VS</Text>
        <View className="min-w-0 flex-1 items-center gap-2 px-2">
          <TeamAvatar name={match.teamB.name} logoUrl={match.teamB.logoUrl} />
          <MarqueeText
            text={match.teamB.name}
            align="center"
            style={styles.teamName}
            containerStyle={styles.teamNameShell}
          />
        </View>
      </View>

      <Button
        onPress={onStartPress}
        disabled={startDisabled}
        label={buttonLabel}
        className="w-full"
      />

      {timeHint ? (
        <Text className="text-center font-sans text-sm text-on-surface-variant">{timeHint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  teamName: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.cardTitle,
    lineHeight: 22,
    color: colors.text,
  },
  teamNameShell: {
    alignSelf: 'stretch',
  },
});
