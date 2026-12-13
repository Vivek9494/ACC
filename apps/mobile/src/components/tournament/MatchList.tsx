import { colors, palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';
import {
  BallType,
  MatchCardDisplayState,
  type BallType as BallTypeValue,
  type MatchListItem,
} from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  formatMatchCardCenterSchedule,
  formatMatchListDeletedAttribution,
} from '../../lib/match-display';
import { Button } from '../ui/Button';
import { INPUT_SHADOW_STYLE } from '../ui/fieldStyles';
import { MarqueeText } from '../ui/MarqueeText';
import { Text } from '../ui/Text';
import { MatchHomeAwayBadge } from '../match/MatchHomeAwayBadge';
import { MatchCardDisplayBadge } from './MatchCardDisplayBadge';
import { MatchDeletedBadge } from './MatchDeletedBadge';

const LOGO_SIZE = 40;
const CENTER_COL_WIDTH = 92;
const FALLBACK_BG = palette.navyTint;

function teamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function MatchCardTeamLogo({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}): React.ReactElement {
  const resolved = logoUrl?.trim() ? logoUrl.trim() : null;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const showImage = Boolean(resolved && !failed);

  return (
    <View style={styles.logoRing}>
      {showImage && resolved ? (
        <Image
          source={{ uri: resolved }}
          style={styles.logoImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name} logo`}
        />
      ) : (
        <View style={styles.logoFallback} accessibilityLabel={name}>
          <Text variant="secondary" className="font-sans-semibold text-on-surface">
            {teamInitials(name)}
          </Text>
        </View>
      )}
    </View>
  );
}

function TeamColumn({
  name,
  logoUrl,
  side,
}: {
  name: string;
  logoUrl: string | null;
  side: 'left' | 'right';
}): React.ReactElement {
  const logo = <MatchCardTeamLogo name={name} logoUrl={logoUrl} />;
  const label = (
    <MarqueeText
      text={name}
      style={styles.teamName}
      containerStyle={styles.teamNameShell}
      align={side === 'left' ? 'right' : 'left'}
    />
  );

  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-2">
      {side === 'left' ? (
        <>
          {label}
          {logo}
        </>
      ) : (
        <>
          {logo}
          {label}
        </>
      )}
    </View>
  );
}

function TeamScoreRow({
  scoreA,
  scoreB,
}: {
  scoreA: string | null;
  scoreB: string | null;
}): React.ReactElement {
  return (
    <View className="flex-row items-start gap-2">
      <View className="min-w-0 flex-1 items-center">
        {scoreA ? (
          <Text
            variant="secondary"
            className="text-center font-sans-semibold text-on-surface-variant"
            numberOfLines={1}
          >
            {scoreA}
          </Text>
        ) : null}
      </View>
      <View style={styles.centerSpacer} />
      <View className="min-w-0 flex-1 items-center">
        {scoreB ? (
          <Text
            variant="secondary"
            className="text-center font-sans-semibold text-on-surface-variant"
            numberOfLines={1}
          >
            {scoreB}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function MatchCenterColumn({
  match,
  showSchedule,
}: {
  match: MatchListItem;
  showSchedule: boolean;
}): React.ReactElement {
  const { timeLabel, dateLabel } = formatMatchCardCenterSchedule(match);

  return (
    <View style={styles.centerCol}>
      {showSchedule ? (
        <>
          <Text
            variant="caption"
            className="text-center font-sans-bold text-primary"
            numberOfLines={1}
          >
            {timeLabel}
          </Text>
          {dateLabel ? (
            <Text
              variant="caption"
              className="text-center font-sans-medium uppercase text-outline"
              style={styles.dateLabel}
              numberOfLines={1}
            >
              {dateLabel}
            </Text>
          ) : null}
        </>
      ) : null}
      <MatchCardDisplayBadge
        state={match.state}
        variant="tournamentPrimary"
        size="caption"
      />
    </View>
  );
}

function VenueRow({ venue }: { venue: string }): React.ReactElement {
  return (
    <View className="flex-row items-center gap-2">
      <MaterialIcons name="location-on" size={18} color={colors.textMuted} />
      <Text variant="secondary" className="flex-1 text-on-surface-variant" numberOfLines={2}>
        {venue}
      </Text>
    </View>
  );
}

function MatchListCard({
  match,
  onPress,
  onWatchLivePress,
  onScorecardPress,
  showLiveMatchDetails = false,
  showMatchVenue,
}: {
  match: MatchListItem;
  onPress: () => void;
  onWatchLivePress: () => void;
  onScorecardPress: () => void;
  showLiveMatchDetails?: boolean;
  /** Leather only — Tennis uses one tournament-level ground. */
  showMatchVenue: boolean;
}): React.ReactElement {
  const isDeleted = match.isDeleted === true;
  const isLive = !isDeleted && match.displayState === MatchCardDisplayState.Live;
  const isCancelled = !isDeleted && match.displayState === MatchCardDisplayState.Cancelled;
  const isCompletedTerminal =
    !isDeleted && match.displayState === MatchCardDisplayState.Completed;
  const isScheduled = !isDeleted && match.displayState === MatchCardDisplayState.Scheduled;
  const venue = showMatchVenue ? match.groundLocation?.trim() : undefined;
  const showVenueRow = isScheduled && Boolean(venue);
  const hasTeamScores = Boolean(match.teamA.scoreLine || match.teamB.scoreLine);
  const showResultSummary = isCompletedTerminal && Boolean(match.resultSummary);
  /** Time + date in the centre only before the match starts (and cancelled). */
  const showCenterSchedule =
    !isDeleted &&
    (match.displayState === MatchCardDisplayState.Scheduled ||
      match.displayState === MatchCardDisplayState.Cancelled);

  const bodyGap = showResultSummary
    ? 'gap-2'
    : hasTeamScores || showVenueRow
      ? 'gap-6'
      : 'gap-4';

  const onCardPress = isDeleted
    ? onPress
    : isLive
      ? onWatchLivePress
      : isCancelled || isCompletedTerminal
        ? onScorecardPress
        : onPress;

  const shellClass = `rounded-control border border-outline-variant bg-surface p-2 ${
    isDeleted
      ? 'border-primary bg-surface-container-low opacity-75'
      : isLive
        ? 'border-primary/30'
        : isCancelled
          ? 'border-error/20'
          : ''
  }`;

  /** Main body is pressable; footer Buttons stay siblings (no nested <button> on web). */
  return (
    <View className={shellClass} style={INPUT_SHADOW_STYLE}>
      {isDeleted || match.homeAway ? (
        <Pressable
          accessibilityRole="button"
          onPress={onCardPress}
          className="self-start active:opacity-90"
        >
          {isDeleted ? (
            <MatchDeletedBadge />
          ) : match.homeAway ? (
            <MatchHomeAwayBadge homeAway={match.homeAway} />
          ) : null}
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={onCardPress}
        className={`${bodyGap} active:opacity-90`}
      >
        <View className="gap-2">
          <View className="flex-row items-center gap-2">
            <TeamColumn name={match.teamA.name} logoUrl={match.teamA.logoUrl} side="left" />
            {isDeleted ? (
              <View style={styles.centerSpacer} />
            ) : (
              <MatchCenterColumn match={match} showSchedule={showCenterSchedule} />
            )}
            <TeamColumn name={match.teamB.name} logoUrl={match.teamB.logoUrl} side="right" />
          </View>

          {hasTeamScores ? (
            <TeamScoreRow scoreA={match.teamA.scoreLine} scoreB={match.teamB.scoreLine} />
          ) : null}
        </View>

        {isDeleted ? (
          <Text variant="secondary" className="text-center text-on-surface-variant">
            {formatMatchListDeletedAttribution(match)}
          </Text>
        ) : null}

        {showResultSummary && match.resultSummary ? (
          <Text variant="secondary" className="text-center font-sans-bold text-primary">
            {match.resultSummary}
          </Text>
        ) : null}

        {showVenueRow && venue ? <VenueRow venue={venue} /> : null}
      </Pressable>

      {isLive ? (
        showLiveMatchDetails ? (
          <View className="flex-row gap-2">
            <Button
              label="Watch Live"
              variant="primary"
              className="min-w-0 flex-1"
              onPress={onWatchLivePress}
            />
            <Button
              label="Details"
              variant="tertiary"
              className="min-w-0 flex-1"
              onPress={onPress}
            />
          </View>
        ) : (
          <Button
            label="Watch Live"
            variant="primary"
            className="w-full"
            onPress={onWatchLivePress}
          />
        )
      ) : null}
    </View>
  );
}

export interface MatchListProps {
  matches: MatchListItem[];
  onMatchPress: (matchId: string) => void;
  onWatchLivePress: (matchId: string) => void;
  onScorecardPress: (matchId: string) => void;
  /** Admin / Club Manager — secondary Details CTA beside Watch Live on live cards. */
  showLiveMatchDetails?: boolean;
  /** Tournament ball type — venue row only on Leather match cards. */
  ballType: BallTypeValue;
}

/** Tournament Matches tab — date-ordered match cards. */
export function MatchList({
  matches,
  onMatchPress,
  onWatchLivePress,
  onScorecardPress,
  showLiveMatchDetails = false,
  ballType,
}: MatchListProps): React.ReactElement {
  const showMatchVenue = ballType === BallType.Leather;

  return (
    <View className="gap-4">
      {matches.map((match) => (
        <MatchListCard
          key={match.id}
          match={match}
          onPress={() => onMatchPress(match.id)}
          onWatchLivePress={() => onWatchLivePress(match.id)}
          onScorecardPress={() => onScorecardPress(match.id)}
          showLiveMatchDetails={showLiveMatchDetails}
          showMatchVenue={showMatchVenue}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  logoRing: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: FALLBACK_BG,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  logoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FALLBACK_BG,
  },
  centerCol: {
    width: CENTER_COL_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  centerSpacer: {
    width: CENTER_COL_WIDTH,
  },
  dateLabel: {
    letterSpacing: 0.5,
  },
  teamName: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.secondary,
    lineHeight: 20,
    color: colors.text,
  },
  teamNameShell: {
    flex: 1,
    minWidth: 0,
  },
});
