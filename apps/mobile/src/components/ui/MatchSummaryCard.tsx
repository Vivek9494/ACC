import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import type { HomeAway } from '@acc/types';
import {
  lightSecondaryCardGradient,
  matchDetailsCardGradient,
  palette,
} from '@/theme/colors';
import { radius } from '@/theme/radius';
import { TYPE } from '@/theme/typography';

import { MatchHomeAwayBadgeOrNull } from '../match/MatchHomeAwayBadge';
import { Card } from './Card';
import { MarqueeText } from './MarqueeText';
import { StatusPill, type StatusPillTintTone } from './StatusPill';
import { TeamAvatar } from './TeamAvatar';
import { Text } from './Text';

export type MatchSummaryCardStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED';

/** Light primary (orange) / light secondary (teal) tint for Home Upcoming cards. */
export type MatchSummarySurfaceTint = StatusPillTintTone;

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
  /**
   * Home Upcoming alternating surfaces — light primary / light secondary.
   * Omit for Live / Completed / default white cards.
   */
  surfaceTint?: MatchSummarySurfaceTint;
  onPress?: () => void;
}

function splitScheduleLine(line: string): { datePart: string; timePart: string | null } {
  const sep = ' • ';
  const index = line.indexOf(sep);
  if (index < 0) {
    return { datePart: line, timePart: null };
  }
  return {
    datePart: line.slice(0, index),
    timePart: line.slice(index + sep.length),
  };
}

function TeamRow({
  team,
  showScore,
  tinted,
}: {
  team: MatchSummaryTeamProps;
  showScore: boolean;
  tinted: boolean;
}): React.ReactElement {
  const scoreVisible = showScore && team.score;
  const scoreClass = team.isWinner ? 'text-primary' : 'text-on-surface';
  const nameColor = tinted
    ? palette.navy
    : team.isWinner
      ? palette.orange
      : palette.navy;

  return (
    <View className="flex-row items-center gap-3">
      <TeamAvatar name={team.name} logoUrl={team.logoUrl} size="xs" whiteRing={tinted} />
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

function CardBody({
  tournamentName,
  teamA,
  teamB,
  status,
  infoLine,
  resultLine,
  homeAway,
  dateTimeLine,
  surfaceTint,
}: Omit<MatchSummaryCardProps, 'onPress'>): React.ReactElement {
  const showScore = status !== 'UPCOMING';
  const tinted = surfaceTint != null;
  const timeColor =
    surfaceTint === 'secondary' ? palette.tealText : palette.orangeText;
  const footerLine =
    status === 'LIVE' || status === 'UPCOMING'
      ? infoLine
      : status === 'COMPLETED'
        ? resultLine
        : null;
  const schedule = dateTimeLine ? splitScheduleLine(dateTimeLine) : null;
  const dividerColor =
    surfaceTint === 'secondary' ? palette.tealBorder : palette.orangeBorder;

  return (
    <View className="gap-4">
      <View className="gap-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text
            variant="secondary"
            numberOfLines={1}
            className={
              tinted
                ? 'flex-1 font-sans-medium'
                : 'flex-1 font-sans-medium text-on-surface-variant'
            }
            style={tinted ? { color: palette.navySecondary } : undefined}
          >
            {tournamentName}
          </Text>
          <View className="shrink-0 flex-row items-center gap-1.5">
            <MatchHomeAwayBadgeOrNull homeAway={homeAway} onTintTone={surfaceTint} />
            {status === 'LIVE' ? <StatusPill variant="live" label="Live" /> : null}
            {status === 'UPCOMING' ? (
              <StatusPill
                variant="upcoming"
                label="Upcoming"
                onTintTone={surfaceTint}
              />
            ) : null}
          </View>
        </View>
        {schedule && tinted ? (
          <Text variant="secondary" className="font-sans">
            <Text
              variant="secondary"
              className="font-sans"
              style={{ color: palette.navySecondary }}
            >
              {schedule.datePart}
            </Text>
            {schedule.timePart ? (
              <Text variant="secondary" className="font-sans" style={{ color: timeColor }}>
                {` • ${schedule.timePart}`}
              </Text>
            ) : null}
          </Text>
        ) : null}
        {dateTimeLine && !tinted ? (
          <Text variant="secondary" className="font-sans text-on-surface-variant">
            {dateTimeLine}
          </Text>
        ) : null}
      </View>

      <TeamRow team={teamA} showScore={showScore} tinted={tinted} />

      <View
        className={tinted ? 'h-0.75' : 'h-0.75 bg-separator'}
        style={tinted ? { backgroundColor: dividerColor, opacity: 0.55 } : undefined}
      />

      <TeamRow team={teamB} showScore={showScore} tinted={tinted} />

      {footerLine ? (
        <Text
          variant="secondary"
          className={
            tinted
              ? 'font-sans-semibold'
              : `font-sans-semibold ${
                  status === 'COMPLETED' ? 'text-primary-700' : 'text-tertiary'
                }`
          }
          style={tinted ? { color: palette.navySecondary } : undefined}
        >
          {footerLine}
        </Text>
      ) : null}
    </View>
  );
}

/** Featured match card — white+accent by default; light tint surfaces for Home Upcoming. */
export function MatchSummaryCard({
  tournamentName,
  teamA,
  teamB,
  status,
  infoLine,
  resultLine,
  homeAway,
  dateTimeLine,
  surfaceTint,
  onPress,
}: MatchSummaryCardProps): React.ReactElement {
  const body = (
    <CardBody
      tournamentName={tournamentName}
      teamA={teamA}
      teamB={teamB}
      status={status}
      infoLine={infoLine}
      resultLine={resultLine}
      homeAway={homeAway}
      dateTimeLine={dateTimeLine}
      surfaceTint={surfaceTint}
    />
  );

  if (surfaceTint) {
    const isSecondary = surfaceTint === 'secondary';
    const gradient = isSecondary ? lightSecondaryCardGradient : matchDetailsCardGradient;
    const borderColor = isSecondary ? palette.tealBorder : palette.orangeBorder;

    const tintedInner = (
      <LinearGradient
        colors={[...gradient]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.gradientInner, { borderColor }]}
      >
        {body}
      </LinearGradient>
    );

    if (onPress) {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={styles.tintOuter}
          className="active:opacity-90"
        >
          {tintedInner}
        </Pressable>
      );
    }
    return <View style={styles.tintOuter}>{tintedInner}</View>;
  }

  return (
    <Card accent onPress={onPress} className="rounded-control">
      {body}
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
  tintOuter: {
    borderRadius: radius,
  },
  gradientInner: {
    borderRadius: radius,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 16,
  },
});
