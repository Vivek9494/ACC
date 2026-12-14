import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { matchDetailsCardGradient } from '../../theme/colors';
import { radius } from '../../theme/radius';

/**
 * Scorecard plate — vertical primary tint gradient (same stops as Match Details).
 * Used for Fall of Wickets rows and the batting TOTAL row.
 */
export function ScorecardPrimaryGradientCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.ReactElement {
  return (
    <LinearGradient
      colors={[...matchDetailsCardGradient]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={[styles.card, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 10,
    overflow: 'hidden',
  },
});
