import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ACCENT_GRADIENT } from './AccentGradientFill';
import { Text } from './Text';
import { radius } from '../../theme/radius';

export interface NavyPillTabOption<T extends string> {
  value: T;
  label: string;
  /** Optional count badge (Tournament Browse style). */
  count?: number;
}

export interface NavyPillTabBarProps<T extends string> {
  options: readonly NavyPillTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

const TRACK_PAD = 4;
const TAB_HEIGHT = 46;
const PILL_RADIUS = 12;
const TRACK_GRADIENT = ['#0B4F82', '#01406D', '#013257'] as const;
const LABEL_INACTIVE_OPACITY = 0.75;
const PRESS_SCALE = 0.96;
const PRESS_MS = 120;
const SEGMENT_H_PAD = 10;
const PILL_MS = 220;

/**
 * Navy track + orange active pill — same chrome as Tournament List
 * Live / Completed / Cancelled ({@link TournamentBrowseTabBar}).
 * Discrete selection (no pager); pill animates to the selected index.
 */
export function NavyPillTabBar<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: NavyPillTabBarProps<T>): React.ReactElement {
  const [trackInnerWidth, setTrackInnerWidth] = useState(0);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const pillIndex = useSharedValue(selectedIndex);

  useEffect(() => {
    pillIndex.value = withTiming(selectedIndex, { duration: PILL_MS });
  }, [pillIndex, selectedIndex]);

  const onTrackLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setTrackInnerWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }, []);

  const tabCount = Math.max(options.length, 1);
  const segmentWidth =
    trackInnerWidth > 0 ? (trackInnerWidth - TRACK_PAD * 2) / tabCount : 0;

  const pillStyle = useAnimatedStyle(() => {
    if (segmentWidth <= 0) {
      return { opacity: 0, width: 0, transform: [{ translateX: 0 }] };
    }
    return {
      opacity: 1,
      width: segmentWidth,
      transform: [{ translateX: pillIndex.value * segmentWidth }],
    };
  }, [segmentWidth]);

  return (
    <View
      style={styles.wrap}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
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
        {options.map((option) => (
          <NavyPillTabSegment
            key={option.value}
            option={option}
            selected={option.value === value}
            onPress={() => {
              if (option.value === value) {
                return;
              }
              void Haptics.selectionAsync().catch(() => undefined);
              onChange(option.value);
            }}
          />
        ))}
      </LinearGradient>
    </View>
  );
}

function NavyPillTabSegment<T extends string>({
  option,
  selected,
  onPress,
}: {
  option: NavyPillTabOption<T>;
  selected: boolean;
  onPress: () => void;
}): React.ReactElement {
  const pressScale = useSharedValue(1);

  const labelMotionStyle = useAnimatedStyle(() => ({
    opacity: selected ? 1 : LABEL_INACTIVE_OPACITY,
    transform: [{ scale: pressScale.value }],
  }));

  const handlePress = useCallback(() => {
    if (selected) {
      return;
    }
    pressScale.value = withSequence(
      withTiming(PRESS_SCALE, { duration: PRESS_MS / 2 }),
      withTiming(1, { duration: PRESS_MS / 2 }),
    );
    onPress();
  }, [onPress, pressScale, selected]);

  const showCount = typeof option.count === 'number';

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={
        showCount ? `${option.label} ${option.count}` : option.label
      }
      style={styles.segment}
    >
      <Animated.View style={[styles.labelWrap, labelMotionStyle]}>
        <Text
          style={[styles.label, selected ? styles.labelActive : styles.labelInactive]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {option.label}
        </Text>
      </Animated.View>
      {showCount ? (
        <View style={[styles.badge, selected ? styles.badgeActive : styles.badgeInactive]}>
          <Text
            style={[
              styles.badgeText,
              selected ? styles.badgeTextActive : styles.badgeTextInactive,
            ]}
          >
            {option.count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: TAB_HEIGHT,
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius,
    padding: TRACK_PAD,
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
    fontFamily: 'Montserrat_600SemiBold',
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
    backgroundColor: '#F5FEFE',
  },
  badgeInactive: {
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 18,
    fontFamily: 'Montserrat_600SemiBold',
    textAlign: 'center',
  },
  badgeTextActive: {
    color: '#01406D',
  },
  badgeTextInactive: {
    color: 'rgba(255,255,255,0.85)',
  },
});
