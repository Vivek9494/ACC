import { BallType, type BallType as BallTypeValue } from '@acc/types';
import { Image, type ImageStyle, type StyleProp } from 'react-native';

import LEATHER_BALL from '../../../assets/icons/leather-ball.png';
import TENNIS_BALL from '../../../assets/icons/tennis-ball.png';

const BALL_SOURCES: Record<BallTypeValue, { source: number; defaultLabel: string }> = {
  [BallType.Tennis]: {
    source: TENNIS_BALL,
    defaultLabel: 'Tennis ball',
  },
  [BallType.Leather]: {
    source: LEATHER_BALL,
    defaultLabel: 'Leather ball',
  },
};

export interface BallTypeIconProps {
  /** Ball type from `@acc/types` (`LEATHER` | `TENNIS`). */
  ballType?: BallTypeValue | null;
  /** Square edge length in px. Default 24. */
  size?: number;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}

/** Shared leather / tennis ball PNG — tournament cards, selectors, switches (§6.1). */
export function BallTypeIcon({
  ballType,
  size = 24,
  style,
  accessibilityLabel,
}: BallTypeIconProps): React.ReactElement | null {
  if (!ballType) {
    return null;
  }

  const config = BALL_SOURCES[ballType];
  if (!config) {
    return null;
  }

  return (
    <Image
      source={config.source}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? config.defaultLabel}
    />
  );
}
