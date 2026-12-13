/**
 * ACC brand hues — Navy / Teal / Ice / Orange.
 * Orange = primary CTA + highlights; Teal = secondary + success; Navy = text/icons.
 */
export const palette = {
  orange: '#FF7A0F',
  orangeLight: '#FF9A45',
  orangeDark: '#E8650A',
  orangeTint: '#FFEEDF',
  orangeText: '#C85A00',
  teal: '#01B4BA',
  tealLight: '#2CCACF',
  tealDark: '#009CA2',
  /** Deeper teal — Home MoM card gradient end. */
  tealDeep: '#008A91',
  tealTint: '#DFF6F6',
  tealText: '#00858A',
  navy: '#01406D',
  navySecondary: '#4F7393',
  navyMuted: '#8FA6B8',
  navyTint: '#E2EBF2',
  error: '#E5484D',
} as const;

export const colors = {
  primary: '#FF7A0F',
  primaryDark: '#E8650A',
  primaryLight: '#FFEEDF',
  /** Text on orange-tint surfaces. */
  primaryText: '#C85A00',
  secondary: '#01B4BA',
  secondaryDark: '#009CA2',
  secondaryLight: '#DFF6F6',
  secondaryDeep: '#01406D',
  sky: '#2CCACF',
  teal: '#01B4BA',
  gold: '#FF9A45',
  background: '#EBECF0',
  surface: '#FFFFFF',
  surfaceMuted: '#E2EBF2',
  border: '#DCEBEE',
  text: '#01406D',
  textMuted: '#4F7393',
  textInverse: '#FFFFFF',
  shadow: '#01406D',
  placeholder: '#8FA6B8',
  error: '#E5484D',
} as const;

/** Home "Select Man of the Match" card — diagonal gradient (#01B4BA → #008A91). */
export const momCardGradient = [palette.teal, palette.tealDeep] as const;

/**
 * Soft teal glow under the Home MoM card (iOS/Android shadow props).
 * Web uses {@link momCardGlowBoxShadow} instead.
 */
export const momCardGlow = {
  shadowColor: palette.teal,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.35,
  shadowRadius: 16,
  elevation: 8,
} as const;

/** Expo web equivalent of {@link momCardGlow}. */
export const momCardGlowBoxShadow = '0px 8px 16px rgba(1, 180, 186, 0.35)';

/** React Navigation theme — import separately to avoid pulling navigation types everywhere. */
export function buildNavTheme(): import('@react-navigation/native').Theme {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DefaultTheme } = require('@react-navigation/native') as typeof import('@react-navigation/native');
  return {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };
}
