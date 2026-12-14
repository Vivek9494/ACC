import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  matchDetailsCardGlow,
  matchDetailsCardGlowBoxShadow,
  matchDetailsCardGradient,
  palette,
} from '@/theme/colors';
import { radius } from '@/theme/radius';

/**
 * Rank #1 leaderboard card shell — same surface as Match Details
 * (orange tint gradient + soft glow). Glow on the outer wrapper;
 * gradient clipped inside.
 */
export function LeaderboardTopRankSurface({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.ReactElement {
  return (
    <View
      style={[
        styles.glowOuter,
        Platform.OS === 'web' ? { boxShadow: matchDetailsCardGlowBoxShadow } : matchDetailsCardGlow,
        style,
      ]}
    >
      <LinearGradient
        colors={[...matchDetailsCardGradient]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.gradientInner}
      >
        {children}
      </LinearGradient>
    </View>
  );
}

/** Rank / medal label on a top-ranked card. */
export const LEADERBOARD_TOP_RANK_ACCENT = palette.orangeText;

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    // 4px beyond the list gap so the orange glow doesn't sit on card #2.
    marginBottom: 4,
    backgroundColor: matchDetailsCardGradient[0],
  },
  gradientInner: {
    position: 'relative',
    borderRadius: radius,
    borderWidth: 1,
    borderColor: palette.orangeBorder,
    overflow: 'hidden',
    padding: 16,
  },
});
