import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { TournamentBrowseSectionKey } from '@acc/types';
import { TOURNAMENT_BROWSE_SECTION_LABELS } from '@acc/types';

import { ACCENT_GRADIENT } from '../ui/AccentGradientFill';
import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';

export type TournamentBrowseTabKey = TournamentBrowseSectionKey;

export const TOURNAMENT_BROWSE_TABS: readonly TournamentBrowseTabKey[] = [
  'live',
  'upcoming',
  'completed',
  'cancelled',
] as const;

export const TOURNAMENT_BROWSE_TAB_LABELS: Record<TournamentBrowseTabKey, string> =
  TOURNAMENT_BROWSE_SECTION_LABELS;

export interface TournamentBrowseTabBarProps {
  /** Visible tabs for this user (1…4). Hidden entirely by the parent when length ≤ 1. */
  tabs: readonly TournamentBrowseTabKey[];
  /** Settled tab — labels/a11y only; indicator is driven by {@link pagerProgress}. */
  activeTab: TournamentBrowseTabKey;
  counts: Record<TournamentBrowseTabKey, number>;
  /** Called on tap; parent should only scroll the pager (no mid-animation setState). */
  onTabPress: (tab: TournamentBrowseTabKey) => void;
  /** Continuous 0…(n-1) page progress from the pager scroll handler. */
  pagerProgress: SharedValue<number>;
}

const TRACK_PAD = 4;
const TAB_HEIGHT = 46;
const PILL_RADIUS = 12;
const TRACK_GRADIENT = ['#0B4F82', '#01406D', '#013257'] as const;
const LABEL_INACTIVE_OPACITY = 0.75;
const PRESS_SCALE = 0.96;
const PRESS_MS = 120;
const SEGMENT_H_PAD = 10;

export function fireTournamentBrowseTabHaptic(): void {
  void Haptics.selectionAsync().catch(() => undefined);
}

/**
 * Live · Upcoming · Completed · Cancelled segmented control (variable visible set).
 * Active pill tracks the pager on the UI thread via Reanimated.
 */
export function TournamentBrowseTabBar({
  tabs,
  activeTab,
  counts,
  onTabPress,
  pagerProgress,
}: TournamentBrowseTabBarProps): React.ReactElement {
  const [trackInnerWidth, setTrackInnerWidth] = useState(0);
  const tabCount = tabs.length;

  const onTrackLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setTrackInnerWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }, []);

  const segmentWidth =
    trackInnerWidth > 0 && tabCount > 0
      ? (trackInnerWidth - TRACK_PAD * 2) / tabCount
      : 0;

  const pillStyle = useAnimatedStyle(() => {
    if (segmentWidth <= 0 || tabCount <= 0) {
      return { opacity: 0, width: 0, transform: [{ translateX: 0 }] };
    }
    const x = interpolate(
      pagerProgress.value,
      [0, 1, 2, 3],
      [0, segmentWidth, segmentWidth * 2, segmentWidth * 3],
      Extrapolation.CLAMP,
    );
    return {
      opacity: 1,
      width: segmentWidth,
      transform: [{ translateX: x }],
    };
  }, [segmentWidth, tabCount]);

  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={[...TRACK_GRADIENT]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.track}
        onLayout={onTrackLayout}
      >
        <Animated.View pointerEvents="none" style={[styles.activePill, pillStyle]}>
          <LinearGradient
            colors={[...ACCENT_GRADIENT]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.activePillFill}
          />
        </Animated.View>
        {tabs.map((tab, index) => (
          <BrowseTabSegment
            key={tab}
            tab={tab}
            index={index}
            selected={tab === activeTab}
            count={counts[tab]}
            pagerProgress={pagerProgress}
            onTabPress={onTabPress}
          />
        ))}
      </LinearGradient>
    </View>
  );
}

interface BrowseTabSegmentProps {
  tab: TournamentBrowseTabKey;
  index: number;
  selected: boolean;
  count: number;
  pagerProgress: SharedValue<number>;
  onTabPress: (tab: TournamentBrowseTabKey) => void;
}

function BrowseTabSegment({
  tab,
  index,
  selected,
  count,
  pagerProgress,
  onTabPress,
}: BrowseTabSegmentProps): React.ReactElement {
  const pressScale = useSharedValue(1);

  const labelMotionStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      pagerProgress.value,
      [index - 1, index, index + 1],
      [LABEL_INACTIVE_OPACITY, 1, LABEL_INACTIVE_OPACITY],
      Extrapolation.CLAMP,
    );
    return {
      opacity,
      transform: [{ scale: pressScale.value }],
    };
  }, [index]);

  const onPress = useCallback(() => {
    if (selected) {
      return;
    }
    pressScale.value = withSequence(
      withTiming(PRESS_SCALE, { duration: PRESS_MS / 2 }),
      withTiming(1, { duration: PRESS_MS / 2 }),
    );
    // Haptic fires once the pager settles (single source).
    onTabPress(tab);
  }, [onTabPress, pressScale, selected, tab]);

  const inactiveBadgeStyle =
    tab === 'live'
      ? styles.badgeLive
      : tab === 'upcoming'
        ? styles.badgeUpcoming
        : tab === 'completed'
          ? styles.badgeCompleted
          : styles.badgeCancelledInactive;
  const inactiveBadgeTextStyle =
    tab === 'live'
      ? styles.badgeTextLive
      : tab === 'upcoming'
        ? styles.badgeTextUpcoming
        : tab === 'completed'
          ? styles.badgeTextCompleted
          : styles.badgeTextCancelledInactive;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${TOURNAMENT_BROWSE_TAB_LABELS[tab]} ${count}`}
      style={styles.segment}
    >
      <Animated.View style={[styles.labelWrap, labelMotionStyle]}>
        <Text
          style={[styles.label, selected ? styles.labelActive : styles.labelInactive]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {TOURNAMENT_BROWSE_TAB_LABELS[tab]}
        </Text>
      </Animated.View>
      <View style={[styles.badge, selected ? styles.badgeActive : inactiveBadgeStyle]}>
        <Text
          style={[
            styles.badgeText,
            selected ? styles.badgeTextActive : inactiveBadgeTextStyle,
          ]}
        >
          {count}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 20,
    height: TAB_HEIGHT,
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius,
    padding: TRACK_PAD,
    // 0 10px 22px -10px rgba(1, 64, 109, 0.40)
    shadowColor: '#01406D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 11,
    elevation: 8,
  },
  activePill: {
    position: 'absolute',
    top: TRACK_PAD,
    bottom: TRACK_PAD,
    left: TRACK_PAD,
    borderRadius: PILL_RADIUS,
    // 0 8px 18px -8px rgba(255, 122, 15, 0.45) — moves with the indicator
    shadowColor: '#FF7A0F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 9,
    elevation: 6,
  },
  activePillFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: PILL_RADIUS,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SEGMENT_H_PAD,
    zIndex: 1,
  },
  labelWrap: {
    flexShrink: 1,
    minWidth: 0,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.1,
    color: '#FFFFFF',
  },
  labelActive: {
    fontFamily: 'Montserrat_600SemiBold',
  },
  labelInactive: {
    fontFamily: 'Montserrat_500Medium',
  },
  badge: {
    height: 18,
    minWidth: 18,
    paddingHorizontal: 5,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  badgeLive: {
    backgroundColor: '#FFEEDF',
  },
  badgeUpcoming: {
    backgroundColor: '#E8F0F8',
  },
  badgeCompleted: {
    backgroundColor: '#DFF6F6',
  },
  badgeCancelledInactive: {
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 18,
    fontFamily: 'Montserrat_600SemiBold',
    textAlign: 'center',
  },
  badgeTextActive: {
    color: '#FFFFFF',
  },
  badgeTextLive: {
    color: '#C85A00',
  },
  badgeTextUpcoming: {
    color: '#01406D',
  },
  badgeTextCompleted: {
    color: '#00858A',
  },
  badgeTextCancelledInactive: {
    color: 'rgba(255,255,255,0.85)',
  },
});
