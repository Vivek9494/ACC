/**
 * ACC brand palette — orange #FF7A0F, teal #01B4BA, navy #01406D, background #EBECF0.
 * Components should use semantic aliases (background, surface, text, border, primary, secondary).
 *
 * @type {import('tailwindcss').Config}
 */
const { fonts } = require('@acc/theme');

module.exports = {
  // Shared RN packages ship source with NativeWind classes; without these globs their classes are purged.
  content: [
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
    '../../packages/scoring-ui/src/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  /** Web: avoid css-interop "darkMode media" throw when colorScheme is set. App stays light. */
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ---- Brand: Orange #FF7A0F — primary / action ----
        primary: {
          50: '#FFEEDF',
          100: '#FFEEDF',
          200: '#FFD2AE',
          300: '#FFB87A',
          400: '#FF9A45',
          500: '#FF7A0F',
          600: '#E8650A',
          700: '#C85A00',
          800: '#A34A00',
          900: '#7A3800',
          DEFAULT: '#FF7A0F',
        },
        // ---- Brand: Teal #01B4BA — secondary / success ----
        secondary: {
          50: '#DFF6F6',
          100: '#DFF6F6',
          200: '#A8E3E5',
          300: '#6DD4D8',
          400: '#2CCACF',
          500: '#01B4BA',
          600: '#009CA2',
          700: '#00858A',
          800: '#006E72',
          900: '#01406D',
          DEFAULT: '#01B4BA',
        },
        sky: {
          50: '#DFF6F6',
          100: '#DFF6F6',
          500: '#2CCACF',
          DEFAULT: '#2CCACF',
        },
        teal: {
          50: '#DFF6F6',
          100: '#DFF6F6',
          500: '#01B4BA',
          DEFAULT: '#01B4BA',
        },
        gold: {
          50: '#FFEEDF',
          100: '#FFEEDF',
          500: '#FF9A45',
          DEFAULT: '#FF9A45',
        },
        // ---- Navy scale ----
        stone: {
          50: '#EBECF0',
          100: '#E2EBF2',
          200: '#DCEBEE',
          300: '#DCEBEE',
          400: '#8FA6B8',
          500: '#4F7393',
          600: '#4F7393',
          700: '#01406D',
          800: '#01406D',
          900: '#01406D',
          DEFAULT: '#DCEBEE',
        },
        sand: {
          50: '#EBECF0',
          100: '#EBECF0',
          200: '#E2EBF2',
          300: '#DCEBEE',
          DEFAULT: '#E2EBF2',
        },

        // ---- Semantic aliases — USE THESE IN COMPONENTS ----
        background: '#EBECF0',
        /** Modal dim — navy at 35%. */
        scrim: 'rgba(1, 64, 109, 0.35)',
        /** Pressed fill on white. */
        press: '#E2EBF2',
        surface: '#FFFFFF',
        'surface-muted': '#E2EBF2',
        border: '#DCEBEE',
        text: {
          DEFAULT: '#01406D',
          muted: '#4F7393',
          inverse: '#FFFFFF',
        },
        'text-muted': '#4F7393',
        'text-inverse': '#FFFFFF',

        // ---- Legacy M3 names mapped to brand ----
        'on-surface': {
          DEFAULT: '#01406D',
          variant: '#4F7393',
        },
        'on-background': '#01406D',
        'on-primary': {
          DEFAULT: '#FFFFFF',
          container: '#C85A00',
        },
        'on-secondary': {
          DEFAULT: '#FFFFFF',
          container: '#00858A',
        },
        'on-tertiary': {
          DEFAULT: '#FFFFFF',
          container: '#01406D',
        },
        'on-error': {
          DEFAULT: '#FFFFFF',
          container: '#01406D',
        },
        outline: {
          DEFAULT: '#8FA6B8',
          variant: '#DCEBEE',
        },
        error: {
          DEFAULT: '#E5484D',
          container: '#FFEEDF',
        },
        tertiary: {
          DEFAULT: '#01406D',
          container: '#E2EBF2',
        },
        'inverse-surface': '#01406D',
        'inverse-on-surface': '#FFFFFF',
        'inverse-primary': '#FF9A45',
        separator: '#DCEBEE',
        'surface-container': {
          lowest: '#FFFFFF',
          low: '#EBECF0',
          DEFAULT: '#E2EBF2',
          high: '#E2EBF2',
          highest: '#DCEBEE',
        },
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#EBECF0',
        'surface-container-high': '#E2EBF2',
        'surface-container-highest': '#DCEBEE',
        'surface-bright': '#FFFFFF',
        'surface-dim': '#E2EBF2',
        'surface-variant': '#E2EBF2',
        'primary-container': '#FFEEDF',
        'primary-fixed': '#FFEEDF',
        'secondary-container': '#DFF6F6',
        'secondary-fixed': '#DFF6F6',
        'tertiary-container': '#E2EBF2',
        'tertiary-fixed': '#E2EBF2',
      },
      fontFamily: {
        sans: [fonts.rn.regular],
        'sans-medium': [fonts.rn.medium],
        'sans-semibold': [fonts.rn.semibold],
        'sans-bold': [fonts.rn.bold],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['15px', { lineHeight: '22px' }],
        lg: ['16px', { lineHeight: '24px' }],
        xl: ['18px', { lineHeight: '24px' }],
        '2xl': ['20px', { lineHeight: '28px' }],
        caption: ['12px', { lineHeight: '16px' }],
        body: ['15px', { lineHeight: '22px' }],
        button: ['15px', { lineHeight: '22px' }],
        input: ['16px', { lineHeight: '24px' }],
        'card-title': ['16px', { lineHeight: '24px' }],
        section: ['18px', { lineHeight: '24px' }],
        screen: ['20px', { lineHeight: '28px' }],
      },
      // Keep in sync with apps/mobile/src/theme/radius.ts (`radius = 15`).
      // `full` is reserved for circles / status pills / tab pills (exceptions).
      borderRadius: {
        none: '0px',
        sm: '15px',
        DEFAULT: '15px',
        md: '15px',
        lg: '15px',
        xl: '15px',
        '2xl': '15px',
        '3xl': '15px',
        control: '15px',
        full: '9999px',
      },
      height: {
        '0.75': '0.75px',
      },
      width: {
        '0.5': '0.5px',
      },
    },
  },
  plugins: [],
};
