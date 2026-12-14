import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { TYPE } from '@/theme/typography';
import { INNINGS_TAB_COUNT } from '../lib/scorecardInningsTabs';
import { radius } from '../theme/radius';
import {
  SECONDARY_GLOW,
  SECONDARY_GLOW_FILL,
  TEAL_GRADIENT,
} from './ui/AccentGradientFill';
import { MarqueeText } from './ui/MarqueeText';

const CROSSFADE_MS = 200;
const INACTIVE_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 6,
  elevation: 2,
} as const;

export interface InningsTabsProps {
  tabLabels: readonly string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  /** Larger labels for the Live Scoring Scorecard tab. */
  size?: 'default' | 'scorecard';
}

function InningsTabChip({
  label,
  selected,
  onPress,
  size,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  size: 'default' | 'scorecard';
}): React.ReactElement {
  const progress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(selected ? 1 : 0, { duration: CROSSFADE_MS });
  }, [progress, selected]);

  const inactiveLayerStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
  }));

  const activeLayerStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const padStyle = size === 'scorecard' ? styles.padScorecard : styles.padDefault;
  const labelSize = size === 'scorecard' ? TYPE.body : TYPE.secondary;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={styles.tabPressable}
    >
      <View style={styles.chipShell}>
        {/* Inactive glow/plate — crossfades out when selected */}
        <Animated.View
          pointerEvents="none"
          style={[styles.glowPlate, INACTIVE_SHADOW, inactiveLayerStyle, styles.inactivePlate]}
        />
        {/* Active glow plate — SECONDARY_GLOW; opacity only, no shadow tween */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glowPlate,
            SECONDARY_GLOW,
            { backgroundColor: SECONDARY_GLOW_FILL },
            activeLayerStyle,
          ]}
        />

        <View style={[styles.chipInner, padStyle]}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.inactiveFill, inactiveLayerStyle]}
          />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, activeLayerStyle]}>
            <LinearGradient
              colors={[...TEAL_GRADIENT]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.gradientFill}
            />
          </Animated.View>

          <View style={styles.labelStack} accessible={false}>
            <Animated.View style={[styles.labelLayer, inactiveLayerStyle]}>
              <MarqueeText
                text={label}
                align="center"
                style={[styles.label, { fontSize: labelSize, color: '#01406D' }]}
                containerStyle={styles.labelMarquee}
              />
            </Animated.View>
            <Animated.View style={[styles.labelLayer, styles.labelLayerActive, activeLayerStyle]}>
              <MarqueeText
                text={label}
                align="center"
                style={[styles.labelActive, { fontSize: labelSize, color: '#FFFFFF' }]}
                containerStyle={styles.labelMarquee}
              />
            </Animated.View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Two equal-width innings tabs — batting team names; teal active / white inactive. */
export function InningsTabs({
  tabLabels,
  selectedIndex,
  onSelect,
  size = 'default',
}: InningsTabsProps): React.ReactElement {
  return (
    <View style={styles.row}>
      {Array.from({ length: INNINGS_TAB_COUNT }, (_, idx) => (
        <InningsTabChip
          key={idx}
          label={tabLabels[idx] ?? `Innings ${idx + 1}`}
          selected={idx === selectedIndex}
          onPress={() => onSelect(idx)}
          size={size}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    // Room for teal glow below chips (shadowOffset 10 + radius ~11).
    paddingBottom: 12,
    overflow: 'visible',
  },
  tabPressable: {
    flex: 1,
    minWidth: 0,
  },
  chipShell: {
    position: 'relative',
    overflow: 'visible',
  },
  glowPlate: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
  },
  inactivePlate: {
    backgroundColor: '#FFFFFF',
  },
  chipInner: {
    borderRadius: radius,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  inactiveFill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBEE',
    borderRadius: radius,
  },
  gradientFill: {
    ...StyleSheet.absoluteFillObject,
  },
  padDefault: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 36,
  },
  padScorecard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
  },
  labelStack: {
    minHeight: 20,
    justifyContent: 'center',
  },
  labelLayer: {
    width: '100%',
  },
  labelLayerActive: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
  },
  labelMarquee: {
    alignSelf: 'stretch',
  },
  label: {
    fontFamily: 'Montserrat_500Medium',
    lineHeight: 20,
    textAlign: 'center',
  },
  labelActive: {
    fontFamily: 'Montserrat_600SemiBold',
    lineHeight: 20,
    textAlign: 'center',
  },
});
