/**
 * Montserrat only — matches mobile (`@expo-google-fonts/montserrat` + NativeWind `font-sans*`).
 * Weights loaded on both apps: 400 / 500 / 600 / 700.
 */
export const fonts = {
  family: 'Montserrat',
  weights: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  /** Expo / React Native face names from `@expo-google-fonts/montserrat`. */
  rn: {
    regular: 'Montserrat_400Regular',
    medium: 'Montserrat_500Medium',
    semibold: 'Montserrat_600SemiBold',
    bold: 'Montserrat_700Bold',
  },
} as const;
