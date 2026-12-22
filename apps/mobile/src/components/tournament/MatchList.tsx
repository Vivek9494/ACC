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
import { INPUT_SHADOW_STYLE, Text } from '@acc/ui';
import { venueLocationIsOpenable } from '../../lib/open-tournament-venue';
import { GroundLocationLink } from '../match/GroundLocationLink';
import { MATCH_CARD_CENTER_COL_WIDTH, MatchCardDisplayBadge } from './MatchCardDisplayBadge';
import { MatchDeletedBadge } from './MatchDeletedBadge';

/** Shared with the score row so columns stay aligned under team names. */
const LOGO_SIZE = 40;
const CENTER_COL_WIDTH = MATCH_CARD_CENTER_COL_WIDTH;
/** Gap between name and logo in each team block (and matching score-row spacers). */
const TEAM_INNER_GAP = 8;
const SCORE_ROW_GAP = 6;
/** Between team | centre | team columns — kept tight so full-size scores fit at iPhone SE width. */
const COLUMN_GAP = 4;
/** Score text / compact status badge row height. */
const BOTTOM_SLOT_HEIGHT = 24;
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

function TeamScoreText({ scoreLine }: { scoreLine: string }): React.ReactElement {
  const { primary, overs } = splitMatchListScoreLine(scoreLine);
  return (
    <Text numberOfLines={1} style={styles.scoreLine}>
      <Text style={styles.scorePrimary}>{primary}</Text>
      {overs ? <Text style={styles.scoreOvers}>{` (${overs})`}</Text> : null}
    </Text>
  );
}

/** logo on the card's outer edge + name (top slot), score centred beneath (bottom slot — kept empty so the badge stays aligned). */
function TeamColumn({
  name,
  logoUrl,
  side,
  scoreLine,
  showScoreSlot,
}: {
  name: string;
  logoUrl: string | null;
  side: 'left' | 'right';
  scoreLine: string | null;
  showScoreSlot: boolean;
}): React.ReactElement {
  const logo = <MatchCardTeamLogo name={name} logoUrl={logoUrl} />;
  const label = (
    <Text
      numberOfLines={1}
      ellipsizeMode="tail"
      style={[styles.teamName, { textAlign: side === 'left' ? 'left' : 'right' }]}
    >
      {name}
    </Text>
  );

  return (
    <View style={styles.teamCol}>
      <View style={styles.teamNameRow}>
        {side === 'left' ? (
          <>
            {logo}
            {label}
          </>
        ) : (
          <>
            {label}
            {logo}
          </>
        )}
      </View>
      {showScoreSlot ? (
        <View style={styles.bottomSlot}>
          {scoreLine ? <TeamScoreText scoreLine={scoreLine} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function MatchCenterColumn({
  match,
  showSchedule,
  showBadge,
}: {
  match: MatchListItem;
  showSchedule: boolean;
  showBadge: boolean;
}): React.ReactElement {
  const { timeLabel, dateLabel } = formatMatchCardCenterSchedule(match);

  return (
    <View style={styles.centerCol}>
      <View style={styles.centerTopSlot}>
        {showSchedule ? (
          <>
            <Text
              variant="caption"
              className="text-center font-sans-bold text-outline"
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
      </View>
      {showBadge ? (
        <View style={styles.bottomSlot}>
          <MatchCardDisplayBadge state={match.state} variant="tournamentPrimary" size="caption" />
        </View>
      ) : null}
    </View>
  );
}

function MatchListCard({
  match,
  onPress,
  onWatchLivePress,
  onScorecardPress,
  showMatchVenue,
}: {
  match: MatchListItem;
  onPress: () => void;
  onWatchLivePress: () => void;
  onScorecardPress: () => void;
  /** Leather only — Tennis uses one tournament-level ground. */
  showMatchVenue: boolean;
}): React.ReactElement {
  const { runGuarded } = useSafeNavigate();
  const isDeleted = match.isDeleted === true;
  const isLive = !isDeleted && match.displayState === MatchCardDisplayState.Live;
  const isCancelled = !isDeleted && match.displayState === MatchCardDisplayState.Cancelled;
  const isCompletedTerminal = !isDeleted && match.displayState === MatchCardDisplayState.Completed;
  const isScheduled = !isDeleted && match.displayState === MatchCardDisplayState.Scheduled;
  const venueLocation = {
    address: match.groundLocation,
    latitude: match.geofenceLat,
    longitude: match.geofenceLng,
  };
  const showVenueRow = showMatchVenue && isScheduled && venueLocationIsOpenable(venueLocation);
  const hasTeamScores = Boolean(match.teamA.scoreLine || match.teamB.scoreLine);
  /** Score / badge row — every non-deleted card (empty scores when upcoming); deleted cards only with scores. */
  const showBottomSlot = hasTeamScores || !isDeleted;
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

  /** Main body is pressable; venue link stays a sibling (no nested press). */
  return (
    <View className={shellClass} style={INPUT_SHADOW_STYLE}>
      {isDeleted ? (
        <Pressable
          accessibilityRole="button"
          onPress={onCardPress}
          className="self-start active:opacity-90"
        >
          <MatchDeletedBadge />
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={onCardPress}
        className="active:opacity-90"
        style={styles.cardBody}
      >
        <View style={styles.teamRow}>
          <TeamColumn
            name={match.teamA.name}
            logoUrl={match.teamA.logoUrl}
            side="left"
            scoreLine={match.teamA.scoreLine}
            showScoreSlot={showBottomSlot}
          />
          {isDeleted ? (
            <View style={styles.centerSpacer} />
          ) : (
            <MatchCenterColumn
              match={match}
              showSchedule={showCenterSchedule}
              showBadge={!isCompletedTerminal}
            />
          )}
          <TeamColumn
            name={match.teamB.name}
            logoUrl={match.teamB.logoUrl}
            side="right"
            scoreLine={match.teamB.scoreLine}
            showScoreSlot={showBottomSlot}
          />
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
    </View>
  );
}

export interface MatchListProps {
  matches: MatchListItem[];
  onMatchPress: (matchId: string) => void;
  onWatchLivePress: (matchId: string) => void;
  onScorecardPress: (matchId: string) => void;
  /** Tournament ball type — venue row only on Leather match cards. */
  ballType: BallTypeValue;
}

/** Tournament Matches tab — date-ordered match cards. */
export function MatchList({
  matches,
  onMatchPress,
  onWatchLivePress,
  onScorecardPress,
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
  teamRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: COLUMN_GAP,
  },
  teamCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: SCORE_ROW_GAP,
  },
  teamNameRow: {
    height: LOGO_SIZE,
    alignSelf: 'stretch',
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: TEAM_INNER_GAP,
  },
  centerCol: {
    width: CENTER_COL_WIDTH,
    flexShrink: 0,
    alignItems: 'center',
    gap: SCORE_ROW_GAP,
  },
  centerTopSlot: {
    height: LOGO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  centerSpacer: {
    width: CENTER_COL_WIDTH,
  },
  /** Same height in all three columns so score | badge | score share one line. */
  bottomSlot: {
    height: BOTTOM_SLOT_HEIGHT,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateLabel: {
    letterSpacing: 0.5,
  },
  teamName: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.secondary,
    lineHeight: 20,
    color: colors.text,
    flex: 1,
    minWidth: 0,
  },
  scoreLine: {
    alignSelf: 'stretch',
    textAlign: 'center',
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
