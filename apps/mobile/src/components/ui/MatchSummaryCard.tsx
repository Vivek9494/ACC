import { StyleSheet, View } from 'react-native';

import type { HomeAway } from '@acc/types';
import { colors } from '@/theme/colors';
import { TYPE } from '@/theme/typography';

import { MatchHomeAwayBadgeOrNull } from '../match/MatchHomeAwayBadge';
import { Card } from './Card';
import { MarqueeText } from './MarqueeText';
import { StatusPill } from './StatusPill';
import { TeamAvatar } from './TeamAvatar';
import { Text } from './Text';

export type MatchSummaryCardStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED';

export interface MatchSummaryTeamProps {
  name: string;
  logoUrl?: string | null;
  score?: string | null;
  overs?: string | null;
  isWinner?: boolean;
}

export interface MatchSummaryCardProps {
  tournamentName: string;
  teamA: MatchSummaryTeamProps;
  teamB: MatchSummaryTeamProps;
  status: MatchSummaryCardStatus;
  /** Toss / pre-match status line (blue). Shown for LIVE (and UPCOMING when set). */
  infoLine?: string | null;
  /** Completed-match result line (orange). Shown for COMPLETED only. */
  resultLine?: string | null;
  /** ACC ground-setup responsibility; omitted when unset. */
  homeAway?: HomeAway | null;
  /** Venue-local schedule line shown below the tournament name. */
  dateTimeLine?: string | null;
  onPress?: () => void;
}

function TeamRow({
  team,
  showScore,
}: {
  team: MatchSummaryTeamProps;
  showScore: boolean;
}): React.ReactElement {
  const scoreVisible = showScore && team.score;
  const scoreClass = team.isWinner ? 'text-primary' : 'text-on-surface';
  const nameColor = team.isWinner ? colors.primary : colors.text;

  return (
    <View className="flex-row items-center gap-3">
      <TeamAvatar name={team.name} logoUrl={team.logoUrl} size="xs" />
      <MarqueeText
        text={team.name}
        align="left"
        style={[styles.teamName, { color: nameColor }]}
        containerStyle={styles.teamNameShell}
      />
      {scoreVisible ? (
        <View className="shrink-0 items-end">
          <Text variant="section" className={`font-sans-bold ${scoreClass}`}>
            {team.score}
          </Text>
          {team.overs ? (
            <Text
              variant="caption"
              className="font-sans-medium uppercase tracking-wider text-on-surface-variant"
            >
              {team.overs}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Featured match card with orange left accent (dashboard home screens). */
export function MatchSummaryCard({
  tournamentName,
  teamA,
  teamB,
  status,
  infoLine,
  resultLine,
  homeAway,
  dateTimeLine,
  onPress,
}: MatchSummaryCardProps): React.ReactElement {
  const showScore = status !== 'UPCOMING';
  const footerLine =
    status === 'LIVE' || status === 'UPCOMING'
      ? infoLine
      : status === 'COMPLETED'
        ? resultLine
        : null;

  return (
    <Card accent onPress={onPress} className="gap-4 rounded-control">
      <View className="gap-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text
            variant="secondary"
            className="flex-1 font-sans-medium text-on-surface-variant"
            numberOfLines={1}
          >
            {tournamentName}
          </Text>
          <View className="shrink-0 flex-row items-center gap-1.5">
            <MatchHomeAwayBadgeOrNull homeAway={homeAway} />
            {status === 'LIVE' ? <StatusPill variant="live" label="Live" /> : null}
            {status === 'UPCOMING' ? <StatusPill variant="upcoming" label="Upcoming" /> : null}
          </View>
        </View>
        {dateTimeLine ? (
          <Text variant="secondary" className="font-sans text-on-surface-variant">
            {dateTimeLine}
          </Text>
        ) : null}
      </View>

      <TeamRow team={teamA} showScore={showScore} />

      <View className="h-0.75 bg-separator" />

      <TeamRow team={teamB} showScore={showScore} />

      {footerLine ? (
        <Text
          variant="secondary"
          className={`font-sans-semibold ${
            status === 'COMPLETED' ? 'text-primary-700' : 'text-tertiary'
          }`}
        >
          {footerLine}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  teamName: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: TYPE.cardTitle,
    lineHeight: 22,
  },
  teamNameShell: {
    flex: 1,
    minWidth: 0,
  },
});
