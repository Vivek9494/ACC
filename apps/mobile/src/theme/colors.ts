import { colors } from '@acc/theme';

export {
  palette,
  colors,
  momCardGradient,
  matchDetailsCardGradient,
  matchDetailsCardGlow,
  matchDetailsCardGlowBoxShadow,
  lightSecondaryCardGradient,
  momCardGlow,
  momCardGlowBoxShadow,
} from '@acc/theme';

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
