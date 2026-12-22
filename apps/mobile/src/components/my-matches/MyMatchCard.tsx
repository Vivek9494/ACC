import { MatchCardDisplayState, resolveEffectiveStartTime, type MyMatchListItem } from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@/theme/colors';
import { TYPE } from '@/theme/typography';

import { MatchCardDisplayBadge } from '../tournament/MatchCardDisplayBadge';
import { Button, INPUT_SHADOW_STYLE, TeamAvatar, Text, MarqueeText } from '@acc/ui';

function formatMyMatchDateTimeLine(
  match: Pick<MyMatchListItem, 'matchDate' | 'startTime' | 'delayMinutes'>,
): string {
  const effectiveStart = resolveEffectiveStartTime({
    matchDate: match.matchDate,
    startTime: match.startTime,
    delayMinutes: match.delayMinutes ?? 0,
  });

  if (!match.matchDate && !effectiveStart) {
    return 'Date TBD';
  }

  const instant = effectiveStart ?? (match.matchDate ? `${match.matchDate}T12:00:00.000Z` : null);
  if (!instant) {
    return 'Date TBD';
  }

  const date = instant instanceof Date ? instant : new Date(instant);
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(match.matchDate ?? '');
  const dateLabel = effectiveStart
    ? date.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : day
      ? new Date(
          Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]), 12, 0, 0, 0),
        ).toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : (match.matchDate ?? 'Date TBD');

  if (!effectiveStart) {
    return dateLabel;
  }

  const timeLabel = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${dateLabel} • ${timeLabel}`;
}

/** Compact card metrics — 3 full cards fit above the tab bar on iPhone 17 Pro. */
const CARD = {
  paddingVertical: 14,
  paddingHorizontal: 16,
  headerToDateGap: 4,
  dateToTeamsGap: 6,
  teamRowPaddingVertical: 4,
  dividerMarginVertical: 4,
  resultMarginTop: 6,
  actionsMarginTop: 12,
  dateFontSize: 13,
  dateIconSize: 14,
  resultFontSize: 13,
} as const;

/** Full-width team row — logo + name left, score right. */
function TeamRow({ team }: { team: MyMatchListItem['teamA'] }): React.ReactElement {
  const toneClass = team.isWinner ? 'text-primary' : 'text-on-surface';
  const nameColor = team.isWinner ? colors.primary : colors.text;

  return (
    <View className="flex-row items-center gap-3" style={styles.teamRow}>
      <TeamAvatar name={team.name} logoUrl={team.logoUrl} size="sm" />
      <MarqueeText
        text={team.name}
        align="left"
        style={[styles.teamName, { color: nameColor }]}
        containerStyle={styles.teamNameShell}
      />
      {team.scoreLine ? (
        <Text className={`shrink-0 font-sans-bold ${toneClass}`} style={styles.score}>
          {team.scoreLine}
        </Text>
      ) : null}
    </View>
  );
}

export interface MyMatchCardProps {
  match: MyMatchListItem;
  onPress: () => void;
  onWatchLivePress: () => void;
  onScorecardPress: () => void;
}

/** One row on the My Matches screen. */
export function MyMatchCard({
  match,
  onPress,
  onWatchLivePress,
  onScorecardPress,
}: MyMatchCardProps): React.ReactElement {
  const isLive = match.displayState === MatchCardDisplayState.Live;
  const isCancelled = match.displayState === MatchCardDisplayState.Cancelled;
  const isCompleted = match.displayState === MatchCardDisplayState.Completed;
  const isScheduled = match.displayState === MatchCardDisplayState.Scheduled;
  const showFooterLine = Boolean(match.footerLine && !isCancelled && !isScheduled);

  const cardPress = isLive ? onWatchLivePress : isCancelled ? onScorecardPress : onPress;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={cardPress}
      className={`rounded-control border border-outline-variant bg-surface active:opacity-90 ${isLive ? 'border-primary/30' : isCancelled ? 'border-error/20' : ''}`}
      style={[INPUT_SHADOW_STYLE, styles.card]}
    >
      <View className="flex-row items-center justify-between gap-3">
        <Text
          className="min-w-0 flex-1 font-sans-bold text-xs uppercase tracking-wider text-primary"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {match.tournamentName}
        </Text>
        <MatchCardDisplayBadge state={match.state} size="caption" />
      </View>

      <View className="flex-row items-center gap-2" style={styles.dateRow}>
        <MaterialIcons name="event" size={CARD.dateIconSize} color={colors.textMuted} />
        <Text className="font-sans text-on-surface-variant" style={styles.dateText}>
          {formatMyMatchDateTimeLine(match)}
        </Text>
      </View>

      <View style={styles.teams}>
        <TeamRow team={match.teamA} />
        <View className="h-0.75 bg-separator" style={styles.divider} />
        <TeamRow team={match.teamB} />

        {showFooterLine ? (
          <Text
            className={`font-sans-semibold ${isCompleted ? 'text-primary' : 'text-on-surface-variant'}`}
            style={styles.result}
          >
            {match.footerLine}
          </Text>
        ) : null}
      </View>

      {isLive ? (
        <Button
          label="Watch Live"
          variant="primary"
          className="w-full"
          style={styles.actions}
          onPress={onWatchLivePress}
        />
      ) : null}

      {isCancelled ? (
        <View className="flex-row gap-2" style={styles.actions}>
          <Button
            label="Scorecard"
            variant="tertiary"
            className="min-w-0 flex-1"
            onPress={onScorecardPress}
          />
          <Button label="Details" variant="tertiary" className="min-w-0 flex-1" onPress={onPress} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: CARD.paddingVertical,
    paddingHorizontal: CARD.paddingHorizontal,
  },
  dateRow: {
    marginTop: CARD.headerToDateGap,
  },
  dateText: {
    fontSize: CARD.dateFontSize,
    lineHeight: 18,
  },
  teams: {
    marginTop: CARD.dateToTeamsGap,
  },
  teamRow: {
    paddingVertical: CARD.teamRowPaddingVertical,
  },
  divider: {
    marginVertical: CARD.dividerMarginVertical,
  },
  result: {
    marginTop: CARD.resultMarginTop,
    fontSize: CARD.resultFontSize,
    lineHeight: 18,
  },
  actions: {
    marginTop: CARD.actionsMarginTop,
  },
  teamName: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: TYPE.body,
    lineHeight: 20,
  },
  score: {
    fontSize: TYPE.body,
    lineHeight: 20,
  },
  teamNameShell: {
    flex: 1,
    minWidth: 0,
  },
});
