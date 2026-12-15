import { useCallback, useEffect, useRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';
import {
  getTournamentDetailTabLabel,
  TOURNAMENT_DETAIL_TAB,
  type TournamentDetailTab,
} from '../../lib/tournament-detail-tabs';

const TAB_HEIGHT = 44;
const PRESS_SCALE = 0.96;
const PRESS_MS = 120;
const CROSSFADE_MS = 200;
const STICKY_BG = '#F5FEFE';

const EMOJI_FONT = Platform.select({
  ios: 'Apple Color Emoji',
  android: 'Noto Color Emoji',
  default: undefined,
});

interface TabVisual {
  emoji: string;
  inactiveColors: readonly [string, string];
  inactiveBorder: string;
  inactiveLabel: string;
  /** Bottom stop — opaque fill under the glow plate (inactive). */
  inactiveBottom: string;
  inactiveGlow: string;
  activeColors: readonly [string, string] | readonly [string, string, string];
  activeLabel: string;
  /** Bottom stop — opaque fill under the glow plate (active). */
  activeBottom: string;
  activeGlow: string;
}

const TAB_VISUALS: Record<TournamentDetailTab, TabVisual> = {
  [TOURNAMENT_DETAIL_TAB.Details]: {
    emoji: 'ℹ️',
    inactiveColors: ['#FFECEA', '#FFDAD6'],
    inactiveBorder: '#FFCBC5',
    inactiveLabel: '#C2413A',
    inactiveBottom: '#FFDAD6',
    inactiveGlow: '0 4px 10px -6px rgba(242, 92, 84, 0.18)',
    activeColors: ['#FF8F85', '#F25C54'],
    activeLabel: '#FFFFFF',
    activeBottom: '#F25C54',
    activeGlow: '0 10px 22px -8px rgba(242, 92, 84, 0.40)',
  },

  [TOURNAMENT_DETAIL_TAB.TournamentMatches]: {
    emoji: '🏏',
    inactiveColors: ['#FFF2E4', '#FFE3C8'],
    inactiveBorder: '#FFD2AE',
    inactiveLabel: '#C85A00',
    inactiveBottom: '#FFE3C8',
    inactiveGlow: '0 4px 10px -6px rgba(255, 122, 15, 0.18)',
    activeColors: ['#FF9A45', '#FF7A0F', '#E8650A'],
    activeLabel: '#FFFFFF',
    activeBottom: '#E8650A',
    activeGlow: '0 10px 22px -8px rgba(255, 122, 15, 0.40)',
  },
  [TOURNAMENT_DETAIL_TAB.Teams]: {
    emoji: '👥',
    inactiveColors: ['#FFF8DB', '#FFEDB3'],
    inactiveBorder: '#FFE08A',
    inactiveLabel: '#8A6400',
    inactiveBottom: '#FFEDB3',
    inactiveGlow: '0 4px 10px -6px rgba(245, 180, 0, 0.18)',
    activeColors: ['#FFD966', '#F5B400'],
    activeLabel: '#01406D',
    activeBottom: '#F5B400',
    activeGlow: '0 10px 22px -8px rgba(245, 180, 0, 0.40)',
  },
  // Groups is conditional; keep a distinct sky hue so the row still works when present.
  [TOURNAMENT_DETAIL_TAB.Groups]: {
    emoji: '🗂️',
    inactiveColors: ['#E8F1FF', '#D6E6FF'],
    inactiveBorder: '#C2D9FF',
    inactiveLabel: '#1E5BB8',
    inactiveBottom: '#D6E6FF',
    inactiveGlow: '0 4px 10px -6px rgba(47, 111, 237, 0.18)',
    activeColors: ['#5B9CFF', '#2F6FED'],
    activeLabel: '#FFFFFF',
    activeBottom: '#2F6FED',
    activeGlow: '0 10px 22px -8px rgba(47, 111, 237, 0.40)',
  },
  [TOURNAMENT_DETAIL_TAB.PointsTable]: {
    emoji: '📋',
    inactiveColors: ['#E6F8EE', '#D1F2E0'],
    inactiveBorder: '#B9E9CF',
    inactiveLabel: '#17804D',
    inactiveBottom: '#D1F2E0',
    inactiveGlow: '0 4px 10px -6px rgba(32, 178, 107, 0.18)',
    activeColors: ['#5FD99B', '#20B26B'],
    activeLabel: '#FFFFFF',
    activeBottom: '#20B26B',
    activeGlow: '0 10px 22px -8px rgba(32, 178, 107, 0.35)',
  },
  [TOURNAMENT_DETAIL_TAB.Stats]: {
    emoji: '📈',
    inactiveColors: ['#E3F7F7', '#CDEFF0'],
    inactiveBorder: '#B3E6E8',
    inactiveLabel: '#00858A',
    inactiveBottom: '#CDEFF0',
    inactiveGlow: '0 4px 10px -6px rgba(1, 180, 186, 0.18)',
    activeColors: ['#2CCACF', '#01B4BA', '#009CA2'],
    activeLabel: '#FFFFFF',
    activeBottom: '#009CA2',
    activeGlow: '0 10px 22px -8px rgba(1, 180, 186, 0.35)',
  },
  [TOURNAMENT_DETAIL_TAB.Leaderboard]: {
    emoji: '🥇',
    inactiveColors: ['#F0EDFF', '#E2DDFF'],
    inactiveBorder: '#D2CBFF',
    inactiveLabel: '#5240C7',
    inactiveBottom: '#E2DDFF',
    inactiveGlow: '0 4px 10px -6px rgba(108, 92, 231, 0.18)',
    activeColors: ['#A394FF', '#6C5CE7'],
    activeLabel: '#FFFFFF',
    activeBottom: '#6C5CE7',
    activeGlow: '0 10px 22px -8px rgba(108, 92, 231, 0.40)',
  },
};

const DETAILS_TAB_VISUAL = TAB_VISUALS[TOURNAMENT_DETAIL_TAB.Details];

/**
 * Active Details-tab coral surface — shared by Home Match Poll card and the tab chip.
 * Colours come from {@link TAB_VISUALS} Details entry (not re-typed).
 */
export const TOURNAMENT_DETAILS_ACTIVE_SURFACE = {
  gradient: DETAILS_TAB_VISUAL.activeColors,
  bottom: DETAILS_TAB_VISUAL.activeBottom,
  glowBoxShadow: DETAILS_TAB_VISUAL.activeGlow,
  /** Darker coral (Details inactive label) — left accent on coral cards. */
  accent: DETAILS_TAB_VISUAL.inactiveLabel,
  glow: {
    shadowColor: DETAILS_TAB_VISUAL.activeBottom,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 11,
    elevation: 8,
  },
} as const;

export interface TournamentDetailTabBarProps {
  tabs: readonly TournamentDetailTab[];
  activeTab: TournamentDetailTab;
  onTabPress: (tab: TournamentDetailTab) => void;
  /** When true, solid sticky chrome (#F5FEFE). */
  stuck?: boolean;
}

/**
 * Rainbow chip tabs for tournament detail — visual only; parent owns selection/routes.
 */
export function TournamentDetailTabBar({
  tabs,
  activeTab,
  onTabPress,
  stuck = false,
}: TournamentDetailTabBarProps): React.ReactElement {
  const scrollRef = useRef<ScrollView>(null);
  const scrollXRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const tabLayoutsRef = useRef<Partial<Record<TournamentDetailTab, { x: number; width: number }>>>(
    {},
  );

  const scrollActiveIntoView = useCallback(() => {
    const layout = tabLayoutsRef.current[activeTab];
    const viewport = viewportWidthRef.current;
    if (!layout || viewport <= 0 || !scrollRef.current) {
      return;
    }
    const edgePad = 20;
    const scrollX = scrollXRef.current;
    const left = layout.x;
    const right = layout.x + layout.width;
    let nextX = scrollX;
    if (left < scrollX + edgePad) {
      nextX = Math.max(0, left - edgePad);
    } else if (right > scrollX + viewport - edgePad) {
      nextX = right - viewport + edgePad;
    }
    if (Math.abs(nextX - scrollX) > 1) {
      scrollRef.current.scrollTo({ x: nextX, animated: true });
    }
  }, [activeTab]);

  useEffect(() => {
    const id = requestAnimationFrame(scrollActiveIntoView);
    return () => cancelAnimationFrame(id);
  }, [scrollActiveIntoView, tabs]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollXRef.current = event.nativeEvent.contentOffset.x;
  }, []);

  return (
    <View style={[styles.chrome, stuck ? styles.chromeStuck : null]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.scroll}
        onLayout={(event: LayoutChangeEvent) => {
          viewportWidthRef.current = event.nativeEvent.layout.width;
        }}
        contentContainerStyle={styles.row}
      >
        {tabs.map((tabKey) => (
          <DetailTabChip
            key={tabKey}
            tabKey={tabKey}
            selected={tabKey === activeTab}
            onPress={() => onTabPress(tabKey)}
            onLayoutX={(x, width) => {
              tabLayoutsRef.current[tabKey] = { x, width };
              if (tabKey === activeTab) {
                scrollActiveIntoView();
              }
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
}

interface DetailTabChipProps {
  tabKey: TournamentDetailTab;
  selected: boolean;
  onPress: () => void;
  onLayoutX: (x: number, width: number) => void;
}

function DetailTabChip({
  tabKey,
  selected,
  onPress,
  onLayoutX,
}: DetailTabChipProps): React.ReactElement {
  const visual = TAB_VISUALS[tabKey];
  const progress = useSharedValue(selected ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    progress.value = withTiming(selected ? 1 : 0, { duration: CROSSFADE_MS });
  }, [progress, selected]);

  const inactiveLayerStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
  }));

  const activeLayerStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      [visual.inactiveBorder, 'rgba(0,0,0,0)'],
    ),
  }));

  const handlePress = useCallback(() => {
    if (selected) {
      return;
    }
    pressScale.value = withSequence(
      withTiming(PRESS_SCALE, { duration: PRESS_MS / 2 }),
      withTiming(1, { duration: PRESS_MS / 2 }),
    );
    void Haptics.selectionAsync().catch(() => undefined);
    onPress();
  }, [onPress, pressScale, selected]);

  const label = getTournamentDetailTabLabel(tabKey);

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onLayout={(event: LayoutChangeEvent) => {
        const { x, width } = event.nativeEvent.layout;
        onLayoutX(x, width);
      }}
      style={styles.chipPressable}
    >
      <Animated.View style={scaleStyle}>
        <View style={styles.chipShell}>
          {/* Pre-styled glow plates — opacity crossfade only (no shadowRadius animation). */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glowPlate,
              {
                backgroundColor: visual.inactiveBottom,
                boxShadow: visual.inactiveGlow,
              },
              inactiveLayerStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glowPlate,
              {
                backgroundColor: visual.activeBottom,
                boxShadow: visual.activeGlow,
              },
              activeLayerStyle,
            ]}
          />

          <Animated.View style={[styles.chipInner, borderStyle]}>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, inactiveLayerStyle]}>
              <LinearGradient
                colors={[...visual.inactiveColors]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={styles.gradientFill}
              />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, activeLayerStyle]}>
              <LinearGradient
                colors={[...visual.activeColors]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={styles.gradientFill}
              />
            </Animated.View>

            <View
              style={styles.chipContent}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
            >
              <View style={styles.emojiBox}>
                <RNText
                  allowFontScaling={false}
                  accessible={false}
                  importantForAccessibility="no"
                  style={styles.emoji}
                >
                  {visual.emoji}
                </RNText>
              </View>
              <View style={styles.labelStack}>
                <Animated.View style={[styles.labelLayer, inactiveLayerStyle]}>
                  <Text style={[styles.labelInactive, { color: visual.inactiveLabel }]}>
                    {label}
                  </Text>
                </Animated.View>
                <Animated.View style={[styles.labelLayer, styles.labelLayerActive, activeLayerStyle]}>
                  <Text style={[styles.labelActive, { color: visual.activeLabel }]}>{label}</Text>
                </Animated.View>
              </View>
            </View>
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chrome: {
    backgroundColor: 'transparent',
  },
  chromeStuck: {
    backgroundColor: STICKY_BG,
  },
  scroll: {
    overflow: 'visible',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    // Room for coloured glow below chips (sticky height includes this).
    paddingBottom: 16,
    gap: 10,
  },
  chipPressable: {
    // Let glow extend; shell owns the 44px face height.
  },
  chipShell: {
    height: TAB_HEIGHT,
    borderRadius: radius,
  },
  glowPlate: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
  },
  chipInner: {
    height: TAB_HEIGHT,
    paddingHorizontal: 14,
    borderRadius: radius,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  gradientFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
  },
  chipContent: {
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emojiBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    width: 20,
    fontSize: 16,
    lineHeight: 20,
    fontFamily: EMOJI_FONT,
    textAlign: 'center',
  },
  labelStack: {
    justifyContent: 'center',
  },
  labelLayer: {},
  labelLayerActive: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
  },
  labelInactive: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Montserrat_500Medium',
  },
  labelActive: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Montserrat_600SemiBold',
  },
});
