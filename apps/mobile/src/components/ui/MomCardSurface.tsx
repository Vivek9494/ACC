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
  /**
   * Drop the default top margin when this card sits under another
   * (e.g. Match Details → Playing 11 in a gapped ScrollView).
   */
  flushTop?: boolean;
  /**
   * When true, inner content is not clipped — needed so child PRIMARY_GLOW
   * rows (e.g. Playing 11 confirmed) can cast a soft shadow outside the fill.
   */
  contentOverflowVisible?: boolean;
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
  flushTop = false,
  contentOverflowVisible = false,
}: MomCardSurfaceProps): React.ReactElement {
  return (
    <View
      style={[
        styles.glowOuter,
        flushTop ? styles.glowOuterFlushTop : null,
        { backgroundColor: momCardGradient[0] },
        Platform.OS === 'web' ? { boxShadow: momCardGlowBoxShadow } : momCardGlow,
      ]}
    >
      <View
        className={`rounded-control border border-transparent p-4 ${contentClassName}`.trim()}
        style={[
          styles.gradientInner,
          contentOverflowVisible ? styles.gradientInnerOverflowVisible : null,
        ]}
      >
        {contentOverflowVisible ? (
          <View pointerEvents="none" style={styles.gradientClip}>
            <AccentGradientFill stops={momCardGradient} direction="diagonal" />
          </View>
        ) : (
          <AccentGradientFill stops={momCardGradient} direction="diagonal" />
        )}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    // Scaffold/content `px-4` only → card width = screen − 32 (same as Tournament cards).
    // No vertical margins — Home uses scaffold `gap-6` (24px) between sections.
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
  },
  glowOuterFlushTop: {
    marginTop: 0,
  },
  gradientInner: {
    borderRadius: radius,
    overflow: 'hidden',
  },
  gradientInnerOverflowVisible: {
    overflow: 'visible',
  },
  gradientClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
    overflow: 'hidden',
  },
});
