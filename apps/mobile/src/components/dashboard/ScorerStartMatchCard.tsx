import {
  startMatchAvailableCardMessage,
  isScorerMatchResumable,
  type ScorerStartableMatch,
} from '@acc/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  type AppStateStatus,
  StyleSheet,
  View,
} from 'react-native';

import { TYPE } from '@/theme/typography';

import { Button } from '../ui/Button';
import { MarqueeText } from '../ui/MarqueeText';
import { MomCardSurface } from '../ui/MomCardSurface';
import { TeamAvatar } from '../ui/TeamAvatar';
import { Text } from '../ui/Text';
import { nowMs } from '../../lib/server-clock';

const META_ON_TEAL = 'rgba(255, 255, 255, 0.85)';
const VS_ORANGE = '#FFB27A';
const AVAILABILITY_TICK_MS = 60_000;
const FADE_MS = 200;
const ACTION_SLOT_MIN_HEIGHT = 44;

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

/**
 * Unlock instant from the server field produced by {@link getStartAvailableAt}
 * (kickoff − 30 min) on the dashboard payload.
 */
function startAvailableAtMs(match: ScorerStartableMatch): number | null {
  if (match.startAllowedAt == null) {
    return null;
  }
  const ms = Date.parse(match.startAllowedAt);
  return Number.isFinite(ms) ? ms : null;
}

/** Dashboard card for an assigned per-match Scorer on match day (§11.1). */
export function ScorerStartMatchCard({
  match,
  onStartPress,
  buttonLabel = 'Start Match',
}: ScorerStartMatchCardProps): React.ReactElement {
  const [nowTick, setNowTick] = useState(() => nowMs());
  const fade = useRef(new Animated.Value(1)).current;
  const prevShowButton = useRef<boolean | null>(null);

  useEffect(() => {
    const tick = (): void => setNowTick(nowMs());
    const id = setInterval(tick, AVAILABILITY_TICK_MS);
    const onAppState = (next: AppStateStatus): void => {
      if (next === 'active') {
        tick();
      }
    };
    const sub = AppState.addEventListener('change', onAppState);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  const resumable = isScorerMatchResumable(match.state, match.hasScoringSession);
  // LIVE / rain must stay tappable (same as Match Details Continue Scoring).
  const startFlow = match.bothTeamsFinalized && !resumable;

  const timeWindowOpen = useMemo(() => {
    const availableAt = startAvailableAtMs(match);
    if (availableAt != null) {
      return nowTick >= availableAt;
    }
    return match.canStartMatch;
  }, [match, nowTick]);

  // Start Match CTA only after the unlock instant; verify / continue always show the button.
  const showStartButton = !startFlow || timeWindowOpen;
  const availabilityLine =
    startFlow && !timeWindowOpen
      ? startMatchAvailableCardMessage(match.startAllowedAtLine)
      : null;

  useEffect(() => {
    if (prevShowButton.current === null) {
      prevShowButton.current = showStartButton;
      return;
    }
    if (prevShowButton.current === showStartButton) {
      return;
    }
    prevShowButton.current = showStartButton;
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [fade, showStartButton]);

  return (
    <MomCardSurface contentClassName="gap-0" contentOverflowVisible>
      <Text
        className="font-sans-semibold text-xs uppercase tracking-wider"
        style={{ color: META_ON_TEAL }}
      >
        {match.dateTimeLine}
      </Text>
      <Text
        className="mt-1 font-sans-semibold text-xs uppercase tracking-wider"
        style={{ color: META_ON_TEAL }}
      >
        {match.tournamentName}
      </Text>

      <View className="my-6 flex-row items-center">
        <View className="min-w-0 flex-1 items-center gap-2 px-2">
          <TeamAvatar name={match.teamA.name} logoUrl={match.teamA.logoUrl} whiteRing />
          <MarqueeText
            text={match.teamA.name}
            align="center"
            style={styles.teamName}
            containerStyle={styles.teamNameShell}
          />
        </View>
        <Text
          className="shrink-0 px-2 font-sans-semibold text-base"
          style={{ color: VS_ORANGE }}
        >
          VS
        </Text>
        <View className="min-w-0 flex-1 items-center gap-2 px-2">
          <TeamAvatar name={match.teamB.name} logoUrl={match.teamB.logoUrl} whiteRing />
          <MarqueeText
            text={match.teamB.name}
            align="center"
            style={styles.teamName}
            containerStyle={styles.teamNameShell}
          />
        </View>
      </View>

      <Animated.View style={[styles.actionSlot, { opacity: fade }]}>
        {showStartButton ? (
          <Button onPress={onStartPress} fullWidth accessibilityLabel={buttonLabel}>
            <Text
              style={{
                fontFamily: 'Montserrat_600SemiBold',
                fontSize: TYPE.button,
                color: '#FFFFFF',
              }}
            >
              {buttonLabel}
            </Text>
          </Button>
        ) : availabilityLine ? (
          <Text style={styles.availabilityLine}>{availabilityLine}</Text>
        ) : null}
      </Animated.View>
    </MomCardSurface>
  );
}

const styles = StyleSheet.create({
  teamName: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.cardTitle,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  teamNameShell: {
    alignSelf: 'stretch',
  },
  actionSlot: {
    minHeight: ACTION_SLOT_MIN_HEIGHT,
    justifyContent: 'center',
  },
  availabilityLine: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.secondary,
    lineHeight: 20,
    color: META_ON_TEAL,
    textAlign: 'center',
  },
});
