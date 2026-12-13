import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import {
  momCardGlow,
  momCardGlowBoxShadow,
  momCardGradient,
} from '../../theme/colors';
import { radius } from '../../theme/radius';
import { AccentGradientFill } from './AccentGradientFill';

export interface MomCardSurfaceProps {
  children: ReactNode;
  /**
   * Extra NativeWind classes on the inner padded shell
   * (ActionCard uses `gap-5`; callers may override).
   */
  contentClassName?: string;
}

/**
 * Home “Man of the Match” card chrome — outer glow (no overflow clip) +
 * diagonal teal gradient inside `rounded-control` with `overflow: 'hidden'`.
 *
 * Colours: {@link momCardGradient} (#01B4BA → #008A91), diagonal.
 * Glow: {@link momCardGlow} / {@link momCardGlowBoxShadow}.
 * Padding: `p-4`. Default gap: `gap-5`.
 */
export function MomCardSurface({
  children,
  contentClassName = 'gap-5',
}: MomCardSurfaceProps): React.ReactElement {
  return (
    <View
      style={[
        styles.glowOuter,
        { backgroundColor: momCardGradient[0] },
        Platform.OS === 'web' ? { boxShadow: momCardGlowBoxShadow } : momCardGlow,
      ]}
    >
      <View
        className={`rounded-control border border-transparent p-4 ${contentClassName}`.trim()}
        style={styles.gradientInner}
      >
        <AccentGradientFill stops={momCardGradient} direction="diagonal" />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    // Scroll content is px-4 from the edge; glow needs room (shadowRadius 16 + offset 8).
    marginHorizontal: 8,
    marginTop: 16,
    marginBottom: 16,
  },
  gradientInner: {
    borderRadius: radius,
    overflow: 'hidden',
  },
});
