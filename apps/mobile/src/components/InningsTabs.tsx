import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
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
  ACCENT_GRADIENT,
  PRIMARY_GLOW,
  PRIMARY_GLOW_FILL,
  SECONDARY_GLOW,
  SECONDARY_GLOW_FILL,
  TEAL_GRADIENT,
} from './ui/AccentGradientFill';
import { MarqueeText } from './ui/MarqueeText';

const CROSSFADE_MS = 200;
const TAB_HEIGHT = 44;
const LABEL_LINE_HEIGHT = 20;

const INACTIVE_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 6,
  elevation: 2,
} as const;

export type InningsTabsAccent = 'primary' | 'secondary';

export interface InningsTabsProps {
  tabLabels: readonly string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  /** Larger labels for the Live Scoring Scorecard tab / Stats period tabs. */
  size?: 'default' | 'scorecard';
  /** Active chip colour — orange primary (Stats) or teal secondary (scorecard / Sixes|Fours). */
  accent?: InningsTabsAccent;
  /** Drop shadow / glow under chips. Off for flat Stats period tabs. Default true. */
  showShadow?: boolean;
}

function InningsTabChip({
  label,
  selected,
  onPress,
  size,
  accent,
  showShadow,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  size: 'default' | 'scorecard';
  accent: InningsTabsAccent;
  showShadow: boolean;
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

  const labelSize = size === 'scorecard' ? TYPE.body : TYPE.secondary;
  const usePrimary = accent === 'primary';
  const activeGlow = usePrimary ? PRIMARY_GLOW : SECONDARY_GLOW;
  const activeGlowFill = usePrimary ? PRIMARY_GLOW_FILL : SECONDARY_GLOW_FILL;
  const activeGradient = usePrimary ? ACCENT_GRADIENT : TEAL_GRADIENT;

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
          style={[
            styles.glowPlate,
            showShadow ? INACTIVE_SHADOW : null,
            inactiveLayerStyle,
            styles.inactivePlate,
          ]}
        />
        {/* Active glow plate — opacity only, no shadow tween */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glowPlate,
            showShadow ? activeGlow : null,
            { backgroundColor: activeGlowFill },
            activeLayerStyle,
          ]}
        />

        {/* Overflow-hidden face: gradient / fill only — never wraps the label. */}
        <View style={styles.chipFace}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.inactiveFill, inactiveLayerStyle]}
          />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, activeLayerStyle]}>
            <LinearGradient
              colors={[...activeGradient]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.gradientFill}
            />
          </Animated.View>
        </View>

        {/* Label sits above the clipped face so lineHeight / glyphs are never cut. */}
        <View style={styles.labelOverlay} pointerEvents="none" accessible={false}>
          <View style={styles.labelStack}>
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

/** Two equal-width tabs — primary/secondary active / white inactive. */
export function InningsTabs({
  tabLabels,
  selectedIndex,
  onSelect,
  size = 'default',
  accent = 'secondary',
  showShadow = true,
}: InningsTabsProps): React.ReactElement {
  return (
    <View style={[styles.row, !showShadow ? styles.rowNoShadowPad : null]}>
      {Array.from({ length: INNINGS_TAB_COUNT }, (_, idx) => (
        <InningsTabChip
          key={idx}
          label={tabLabels[idx] ?? `Innings ${idx + 1}`}
          selected={idx === selectedIndex}
          onPress={() => onSelect(idx)}
          size={size}
          accent={accent}
          showShadow={showShadow}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
    // Room for teal glow below chips (shadowOffset 10 + radius ~11).
    paddingBottom: 12,
    overflow: 'visible',
  },
  rowNoShadowPad: {
    paddingBottom: 0,
  },
  tabPressable: {
    flex: 1,
    minWidth: 0,
    height: TAB_HEIGHT,
    minHeight: TAB_HEIGHT,
  },
  chipShell: {
    height: TAB_HEIGHT,
    minHeight: TAB_HEIGHT,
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
  chipFace: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
    overflow: 'hidden',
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
  labelOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 0,
  },
  labelStack: {
    width: '100%',
    minHeight: LABEL_LINE_HEIGHT,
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
    lineHeight: LABEL_LINE_HEIGHT,
    textAlign: 'center',
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  labelActive: {
    fontFamily: 'Montserrat_600SemiBold',
    lineHeight: LABEL_LINE_HEIGHT,
    textAlign: 'center',
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
});
