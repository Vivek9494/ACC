import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { TOURNAMENT_DETAILS_ACTIVE_SURFACE } from '../tournament/TournamentDetailTabBar';
import { radius } from '../../theme/radius';

/** Light coral top stop above the Details-tab active mid/bottom. */
const POLL_CARD_GRADIENT_TOP = '#FFA39B';

export interface MatchPollCardSurfaceProps {
  children: ReactNode;
}

/**
 * Home Match Poll card chrome — outer coral glow + absolute-fill vertical gradient
 * behind content (Details mid/bottom + lighter top). Padding matches Card (`p-4`).
 * Content overflow stays visible so navy CTA glows are not clipped.
 */
export function MatchPollCardSurface({
  children,
}: MatchPollCardSurfaceProps): React.ReactElement {
  const { gradient, bottom, glowBoxShadow, glow } = TOURNAMENT_DETAILS_ACTIVE_SURFACE;
  const colors = [POLL_CARD_GRADIENT_TOP, ...gradient] as const;

  return (
    <View
      style={[
        styles.glowOuter,
        { backgroundColor: bottom, boxShadow: glowBoxShadow },
        glow,
      ]}
    >
      <View style={styles.cardInner}>
        <View pointerEvents="none" style={styles.gradientClip}>
          <LinearGradient
            colors={[...colors]}
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    marginBottom: 16,
    overflow: 'visible',
  },
  cardInner: {
    borderRadius: radius,
    overflow: 'visible',
    padding: 16,
    gap: 16,
  },
  gradientClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
    overflow: 'hidden',
  },
});
