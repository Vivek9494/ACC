import type { TournamentBoundaryLeaderboardEntry } from '@acc/types';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { InningsTabs } from '@acc/scoring-ui';
import { EmptyState, Text } from '@acc/ui';
import { EMPTY_PLAYERS_SMALL_ILLUSTRATION } from '../ui/empty-state-illustrations';
import { PlayerAvatar } from './PlayerAvatar';

const LIST_CROSSFADE_MS = 200;
const SWIPE_THRESHOLD_PX = 48;

const BOUNDARY_TAB_LABELS = ['Most Sixes', 'Most Fours'] as const;

export interface TournamentBoundaryLeaderboardListProps {
  unitLabel: string;
  entries: readonly TournamentBoundaryLeaderboardEntry[];
}

/** Ranked boundary rows — shared by Most Sixes / Most Fours. */
export function TournamentBoundaryLeaderboardList({
  unitLabel,
  entries,
}: TournamentBoundaryLeaderboardListProps): React.ReactElement {
  return (
    <View className="gap-2">
      {entries.map((entry) => (
        <View
          key={entry.userId}
          className="flex-row items-center gap-3 rounded-control border border-outline-variant/30 bg-surface px-3 py-3"
        >
          <Text className="w-6 font-sans-semibold text-sm text-on-surface-variant">
            #{entry.rank}
          </Text>
          <PlayerAvatar
            firstName={entry.firstName}
            profilePhotoUrl={entry.profilePhotoUrl}
            size="sm"
            highlighted={entry.rank === 1}
          />
          <View className="min-w-0 flex-1">
            <Text className="font-sans-semibold text-base text-on-surface" numberOfLines={1}>
              {entry.firstName} {entry.lastName}
            </Text>
            <Text className="font-sans text-sm text-on-surface-variant" numberOfLines={1}>
              {entry.teamName}
            </Text>
          </View>
          <View className="items-end">
            <Text className="font-sans-bold text-xl text-primary">{entry.count}</Text>
            <Text className="font-sans text-caption uppercase tracking-wide text-on-surface-variant">
              {unitLabel}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export interface TournamentBoundaryLeaderboardTabsProps {
  selectedIndex: number;
  onSelect: (index: number) => void;
  mostSixes: readonly TournamentBoundaryLeaderboardEntry[];
  mostFours: readonly TournamentBoundaryLeaderboardEntry[];
}

/** Most Sixes | Most Fours — same teal tabs as scorecard innings. */
export function TournamentBoundaryLeaderboardTabs({
  selectedIndex,
  onSelect,
  mostSixes,
  mostFours,
}: TournamentBoundaryLeaderboardTabsProps): React.ReactElement {
  const isSixes = selectedIndex === 0;
  const entries = isSixes ? mostSixes : mostFours;
  const unitLabel = isSixes ? '6s' : '4s';
  const emptyTitle = isSixes ? 'No sixes yet' : 'No fours yet';

  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = 0;
    opacity.value = withTiming(1, { duration: LIST_CROSSFADE_MS });
  }, [opacity, selectedIndex]);

  const listFadeStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  function selectAdjacent(direction: -1 | 1): void {
    const next = selectedIndex + direction;
    if (next < 0 || next > 1) {
      return;
    }
    onSelect(next);
  }

  const swipeGesture = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-16, 16])
    .onEnd((event) => {
      if (event.translationX <= -SWIPE_THRESHOLD_PX) {
        runOnJS(selectAdjacent)(1);
      } else if (event.translationX >= SWIPE_THRESHOLD_PX) {
        runOnJS(selectAdjacent)(-1);
      }
    });

  return (
    <View className="gap-4">
      <InningsTabs
        tabLabels={BOUNDARY_TAB_LABELS}
        selectedIndex={selectedIndex}
        onSelect={onSelect}
        size="scorecard"
      />

      <GestureDetector gesture={swipeGesture}>
        <Animated.View style={listFadeStyle}>
          {entries.length === 0 ? (
            <EmptyState
              size="compact"
              image={EMPTY_PLAYERS_SMALL_ILLUSTRATION}
              title={emptyTitle}
              description="Stats appear once matches are played."
              padForTabBar={false}
            />
          ) : (
            <TournamentBoundaryLeaderboardList unitLabel={unitLabel} entries={entries} />
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
