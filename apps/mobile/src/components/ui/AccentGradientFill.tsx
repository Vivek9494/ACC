import {
  ACCENT_GRADIENT,
  ACCENT_GRADIENT_PRESSED,
  DESTRUCTIVE_GRADIENT,
  DESTRUCTIVE_GRADIENT_PRESSED,
  NAVY_GRADIENT,
  NAVY_GRADIENT_PRESSED,
  TEAL_GRADIENT,
  TEAL_GRADIENT_PRESSED,
} from '@acc/theme';
import { Platform, StyleSheet, View } from 'react-native';

export {
  ACCENT_GRADIENT,
  ACCENT_GRADIENT_PRESSED,
  PRIMARY_GLOW_FILL,
  TEAL_GRADIENT,
  TEAL_GRADIENT_PRESSED,
  TEAL_GLOW_FILL,
  SECONDARY_GLOW_FILL,
  DESTRUCTIVE_GRADIENT,
  DESTRUCTIVE_GRADIENT_PRESSED,
  DESTRUCTIVE_GLOW_FILL,
  DESTRUCTIVE_FILL,
  NAVY_GRADIENT,
  NAVY_GRADIENT_PRESSED,
  NAVY_GLOW_FILL,
  PRIMARY_GLOW,
  PRIMARY_GLOW_PRESSED,
  SECONDARY_GLOW,
  SECONDARY_GLOW_PRESSED,
  TEAL_GLOW,
  TEAL_GLOW_PRESSED,
  TERTIARY_SHADOW,
  WHITE_BUTTON_SHADOW,
  DESTRUCTIVE_GLOW,
  DESTRUCTIVE_GLOW_PRESSED,
  NAVY_GLOW,
  NAVY_GLOW_PRESSED,
  PRIMARY_GLOW_COMPACT,
  PRIMARY_CHIP_GLOW,
  SOFT_PILL_GLOW,
  SOFT_PILL_GRADIENT,
  WHITE_ICON_SHADOW,
  CARD_SHADOW,
  TAB_BAR_SHADOW,
} from '@acc/theme';

export type AccentGradientDirection = 'vertical' | 'horizontal' | 'diagonal';

function gradientImage(
  stops: readonly string[],
  direction: AccentGradientDirection,
  pressed: boolean,
): string {
  let colors = stops;
  if (pressed && stops === ACCENT_GRADIENT) colors = ACCENT_GRADIENT_PRESSED;
  if (pressed && stops === TEAL_GRADIENT) colors = TEAL_GRADIENT_PRESSED;
  if (pressed && stops === DESTRUCTIVE_GRADIENT) colors = DESTRUCTIVE_GRADIENT_PRESSED;
  if (pressed && stops === NAVY_GRADIENT) colors = NAVY_GRADIENT_PRESSED;
  const axis =
    direction === 'horizontal'
      ? 'to right'
      : direction === 'diagonal'
        ? 'to bottom right'
        : 'to bottom';
  if (colors.length === 2) {
    return `linear-gradient(${axis}, ${colors[0]}, ${colors[1]})`;
  }
  return `linear-gradient(${axis}, ${colors[0]}, ${colors[1]}, ${colors[2]})`;
}

/** Same vertical orange (or teal/destructive) material for primary/secondary buttons and chips. */
export function AccentGradientFill({
  pressed = false,
  stops = ACCENT_GRADIENT,
  direction = 'vertical',
}: {
  pressed?: boolean;
  stops?: readonly string[];
  direction?: AccentGradientDirection;
}): React.ReactElement {
  const image = gradientImage(stops, direction, pressed);
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        Platform.OS === 'web'
          ? ({ backgroundImage: image } as const)
          : { experimental_backgroundImage: image },
      ]}
    />
  );
}
