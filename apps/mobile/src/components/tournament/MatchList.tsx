import { colors, palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';
import {
  BallType,
  MatchCardDisplayState,
  type BallType as BallTypeValue,
  type MatchListItem,
} from '@acc/types';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  formatMatchCardCenterSchedule,
  formatMatchListDeletedAttribution,
} from '../../lib/match-display';
import { useSafeNavigate } from '../../lib/use-safe-navigate';
import { Button } from '../ui/Button';
import { INPUT_SHADOW_STYLE } from '../ui/fieldStyles';
import { MarqueeText } from '../ui/MarqueeText';
import { Text } from '../ui/Text';
import { venueLocationIsOpenable } from '../../lib/open-tournament-venue';
import { GroundLocationLink } from '../match/GroundLocationLink';
import { MatchHomeAwayBadge } from '../match/MatchHomeAwayBadge';
import {
  MATCH_CARD_CENTER_COL_WIDTH,
  MatchCardDisplayBadge,
} from './MatchCardDisplayBadge';
import { MatchDeletedBadge } from './MatchDeletedBadge';

/** Shared with the score row so columns stay aligned under team names. */
const LOGO_SIZE = 40;
const CENTER_COL_WIDTH = MATCH_CARD_CENTER_COL_WIDTH;
/** Gap between name and logo in each team block (and matching score-row spacers). */
const TEAM_INNER_GAP = 8;
const SCORE_ROW_GAP = 6;
const RESULT_ROW_GAP = 10;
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

/** "97/1 (12.3)" → primary + overs; non-score lines (e.g. Yet to Bat) keep overs null. */
function splitMatchListScoreLine(scoreLine: string): { primary: string; overs: string | null } {
  const match = /^(.*?)\s*\(([^)]+)\)$/.exec(scoreLine.trim());
  if (match?.[1] && match[2]) {
    return { primary: match[1].trim(), overs: match[2] };
  }
  return { primary: scoreLine.trim(), overs: null };
}

function TeamScoreText({
  scoreLine,
  align,
}: {
  scoreLine: string;
  align: 'left' | 'right';
}): React.ReactElement {
  const { primary, overs } = splitMatchListScoreLine(scoreLine);
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}
      style={[styles.scoreLine, { textAlign: align }]}
    >
      <Text style={styles.scorePrimary}>{primary}</Text>
      {overs ? <Text style={styles.scoreOvers}>{` (${overs})`}</Text> : null}
    </Text>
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
    <View style={styles.teamBlock}>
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

/**
 * Mirrors the team row so each score sits under its name column:
 * name | gap | logo | row-gap | centre | row-gap | logo | gap | name
 * → score | (gap+logo+row-gap) | centre | (row-gap+logo+gap) | score
 */
function TeamScoreRow({
  scoreA,
  scoreB,
}: {
  scoreA: string | null;
  scoreB: string | null;
}): React.ReactElement {
  return (
    <View style={styles.scoreRow}>
      <View style={styles.scoreCol}>
        {scoreA ? <TeamScoreText scoreLine={scoreA} align="right" /> : null}
      </View>
      <View style={styles.scoreSideSpacer} />
      <View style={styles.centerSpacer} />
      <View style={styles.scoreSideSpacer} />
      <View style={styles.scoreCol}>
        {scoreB ? <TeamScoreText scoreLine={scoreB} align="left" /> : null}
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
  const { runGuarded } = useSafeNavigate();
  const isDeleted = match.isDeleted === true;
  const isLive = !isDeleted && match.displayState === MatchCardDisplayState.Live;
  const isCancelled = !isDeleted && match.displayState === MatchCardDisplayState.Cancelled;
  const isCompletedTerminal =
    !isDeleted && match.displayState === MatchCardDisplayState.Completed;
  const isScheduled = !isDeleted && match.displayState === MatchCardDisplayState.Scheduled;
  const venueLocation = {
    address: match.groundLocation,
    latitude: match.geofenceLat,
    longitude: match.geofenceLng,
  };
  const showVenueRow =
    showMatchVenue && isScheduled && venueLocationIsOpenable(venueLocation);
  const hasTeamScores = Boolean(match.teamA.scoreLine || match.teamB.scoreLine);
  const showResultSummary = isCompletedTerminal && Boolean(match.resultSummary);
  /** Time + date in the centre for all non-deleted cards (same as Scheduled). */
  const showCenterSchedule = !isDeleted;

  const rawCardPress = isDeleted
    ? onPress
    : isLive
      ? onWatchLivePress
      : isCancelled || isCompletedTerminal
        ? onScorecardPress
        : onPress;
  const onCardPress = (): void => {
    runGuarded(rawCardPress);
  };

  const shellClass = `rounded-control border border-outline-variant bg-surface p-2 ${
    isDeleted
      ? 'border-primary bg-surface-container-low opacity-75'
      : isLive
        ? 'border-primary/30'
        : isCancelled
          ? 'border-error/20'
          : ''
  }`;

  /** Main body is pressable; venue link + footer Buttons stay siblings (no nested press). */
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
        className="active:opacity-90"
        style={styles.cardBody}
      >
        <View style={styles.teamsBlock}>
          <View style={styles.teamRow}>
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
      </Pressable>

      {showVenueRow ? (
        <View className="px-1">
          <GroundLocationLink location={venueLocation} />
        </View>
      ) : null}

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
  cardBody: {
    gap: RESULT_ROW_GAP,
  },
  teamsBlock: {
    gap: SCORE_ROW_GAP,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TEAM_INNER_GAP,
  },
  teamBlock: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: TEAM_INNER_GAP,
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
  /**
   * Covers: name↔logo gap + logo + team-row gap before/after centre.
   * Keeps score columns the same width as the MarqueeText name columns.
   */
  scoreSideSpacer: {
    width: LOGO_SIZE + TEAM_INNER_GAP * 2,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scoreCol: {
    flex: 1,
    minWidth: 0,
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
  scoreLine: {
    alignSelf: 'stretch',
  },
  scorePrimary: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: '#01406D',
  },
  scoreOvers: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: '#8FA6B8',
  },
});
