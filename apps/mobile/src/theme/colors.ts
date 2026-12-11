/**
 * LUDBA brand hues — use via semantic tokens in UI:
 * orange=primary CTA + live, blue=structure, sky=upcoming/info, teal=success, gold=highlight only.
 */
export const palette = {
  orange: '#EA7317',
  blue: '#2364AA',
  navy: '#2364AA',
  sky: '#3DA5D9',
  teal: '#73BFB8',
  gold: '#FEC601',
} as const;

export const colors = {
  primary: '#EA7317',
  primaryDark: '#C76214',
  primaryLight: '#FBE3D1',
  /** Orange used as text / errors — brand orange fails AA on white. */
  primaryText: '#B05611',
  secondary: '#2364AA',
  secondaryDark: '#1A4B80',
  secondaryLight: '#D3E0EE',
  secondaryDeep: '#0C233C',
  sky: '#3DA5D9',
  teal: '#73BFB8',
  gold: '#FEC601',
  background: '#EBECF0',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF1F4',
  border: '#C5CDD5',
  text: '#0F1C2A',
  textMuted: '#5B6B7A',
  textInverse: '#FFFFFF',
  shadow: '#000000',
  placeholder: '#5B6B7A',
  error: '#B05611',
} as const;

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
