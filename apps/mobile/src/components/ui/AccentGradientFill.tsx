import { Platform, StyleSheet, View } from 'react-native';

export const ACCENT_GRADIENT = ['#FF9A45', '#FF7A0F', '#E8650A'] as const;
export const ACCENT_GRADIENT_PRESSED = ['#FF8A2A', '#E8650A', '#D45A05'] as const;
export const PRIMARY_GLOW_FILL = '#E8650A';

export const TEAL_GRADIENT = ['#2CCACF', '#01B4BA', '#009CA2'] as const;
export const TEAL_GRADIENT_PRESSED = ['#01B4BA', '#009CA2', '#008A8F'] as const;
/** @deprecated Use {@link SECONDARY_GLOW_FILL}. */
export const TEAL_GLOW_FILL = '#009CA2';
export const SECONDARY_GLOW_FILL = '#009CA2';

export const DESTRUCTIVE_GRADIENT = ['#F27377', '#E5484D', '#CC3A3F'] as const;
export const DESTRUCTIVE_GRADIENT_PRESSED = ['#E5484D', '#CC3A3F', '#B23236'] as const;
export const DESTRUCTIVE_GLOW_FILL = '#CC3A3F';
/** @deprecated Flat mid-red — prefer {@link DESTRUCTIVE_GRADIENT} / {@link DESTRUCTIVE_GLOW_FILL}. */
export const DESTRUCTIVE_FILL = '#E5484D';

/** Medium navy (~10% lighter toward white) — Assign Scorer / navy CTAs. */
export const NAVY_GRADIENT = ['#4E83AB', '#39709A', '#2C6089'] as const;
export const NAVY_GRADIENT_PRESSED = ['#39709A', '#2C6089', '#1F5079'] as const;
export const NAVY_GLOW_FILL = '#2C6089';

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

export const PRIMARY_GLOW = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const PRIMARY_GLOW_PRESSED = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

export const SECONDARY_GLOW = {
  shadowColor: '#01B4BA',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const SECONDARY_GLOW_PRESSED = {
  shadowColor: '#01B4BA',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

/** @deprecated Use {@link SECONDARY_GLOW}. */
export const TEAL_GLOW = SECONDARY_GLOW;
/** @deprecated Use {@link SECONDARY_GLOW_PRESSED}. */
export const TEAL_GLOW_PRESSED = SECONDARY_GLOW_PRESSED;

export const TERTIARY_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 8,
  elevation: 2,
} as const;

/** @deprecated Use {@link TERTIARY_SHADOW}. */
export const WHITE_BUTTON_SHADOW = TERTIARY_SHADOW;

export const DESTRUCTIVE_GLOW = {
  shadowColor: '#E5484D',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const DESTRUCTIVE_GLOW_PRESSED = {
  shadowColor: '#E5484D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

export const NAVY_GLOW = {
  shadowColor: '#23608F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const NAVY_GLOW_PRESSED = {
  shadowColor: '#23608F',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

/** FAB / compact header icon glow — not the standard CTA. */
export const PRIMARY_GLOW_COMPACT = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.45,
  shadowRadius: 10,
  elevation: 8,
} as const;

/** Chip / segmented control glow — not the standard CTA. */
export const PRIMARY_CHIP_GLOW = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.4,
  shadowRadius: 7,
  elevation: 4,
} as const;

/** @deprecated Use {@link DESTRUCTIVE_GLOW}. */
export const SOFT_PILL_GLOW = DESTRUCTIVE_GLOW;
/** @deprecated Use {@link DESTRUCTIVE_GRADIENT}. */
export const SOFT_PILL_GRADIENT = DESTRUCTIVE_GRADIENT;

export const WHITE_ICON_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 6,
  elevation: 2,
} as const;

export const CARD_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 12,
  elevation: 4,
} as const;

export const TAB_BAR_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.45,
  shadowRadius: 15,
  elevation: 12,
} as const;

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
