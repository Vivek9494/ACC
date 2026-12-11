/**
 * ACC brand palette — orange #EA7317, blue #2364AA, sky, teal, gold.
 * Components should use semantic aliases (background, surface, text, border, primary, secondary).
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  /** Web: avoid css-interop "darkMode media" throw when colorScheme is set. App stays light. */
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ---- Brand: Orange #EA7317 — primary / action ----
        primary: {
          50: '#FDF4EC',
          100: '#FBE3D1',
          200: '#F7C7A2',
          300: '#F2AB74',
          400: '#EE8F45',
          500: '#EA7317',
          600: '#C76214',
          700: '#B05611',
          800: '#813F0D',
          900: '#522808',
          DEFAULT: '#EA7317',
        },
        // ---- Brand: Blue #2364AA — structure / headers ----
        secondary: {
          50: '#EDF3F8',
          100: '#D3E0EE',
          200: '#A7C1DD',
          300: '#7BA2CC',
          400: '#4F83BB',
          500: '#2364AA',
          600: '#1E5591',
          700: '#1A4B80',
          800: '#13375E',
          900: '#0C233C',
          DEFAULT: '#2364AA',
        },
        sky: {
          50: '#EFF8FC',
          100: '#D8EDF7',
          500: '#3DA5D9',
          DEFAULT: '#3DA5D9',
        },
        teal: {
          50: '#F4FAF9',
          100: '#E3F2F1',
          500: '#73BFB8',
          DEFAULT: '#73BFB8',
        },
        gold: {
          50: '#FFFAEB',
          100: '#FFF4CC',
          500: '#FEC601',
          DEFAULT: '#FEC601',
        },
        // ---- Cool neutrals ----
        stone: {
          50: '#F7F8FA',
          100: '#EEF1F4',
          200: '#E2E7EC',
          300: '#C5CDD5',
          400: '#A8B3BE',
          500: '#8A97A5',
          600: '#5B6B7A',
          700: '#3D4C59',
          800: '#1A2F45',
          900: '#0F1C2A',
          DEFAULT: '#C5CDD5',
        },
        sand: {
          50: '#FBFCFA',
          100: '#F7F8FA',
          200: '#EEF1F4',
          300: '#E2E7EC',
          DEFAULT: '#EEF1F4',
        },

        // ---- Semantic aliases — USE THESE IN COMPONENTS ----
        background: '#EBECF0',
        /** Modal dim over the page. #111111 at 28%. */
        scrim: 'rgba(17, 17, 17, 0.28)',
        /** Pressed fill on white. Lighter than the page. */
        press: '#F3F3F6',
        surface: '#FFFFFF',
        'surface-muted': '#EEF1F4',
        border: '#C5CDD5',
        text: {
          DEFAULT: '#0F1C2A',
          muted: '#5B6B7A',
          inverse: '#FFFFFF',
        },
        'text-muted': '#5B6B7A',
        'text-inverse': '#FFFFFF',

        // ---- Legacy M3 names mapped to brand (migrate away over time) ----
        'on-surface': {
          DEFAULT: '#0F1C2A',
          variant: '#5B6B7A',
        },
        'on-background': '#0F1C2A',
        'on-primary': {
          DEFAULT: '#0F1C2A',
          container: '#B05611',
        },
        'on-secondary': {
          DEFAULT: '#FFFFFF',
          container: '#1A4B80',
        },
        'on-tertiary': {
          DEFAULT: '#FFFFFF',
          container: '#1A4B80',
        },
        'on-error': {
          DEFAULT: '#FFFFFF',
          container: '#0F1C2A',
        },
        outline: {
          DEFAULT: '#A8B3BE',
          variant: '#C5CDD5',
        },
        /** Validation — darker orange, AA on white. */
        error: {
          DEFAULT: '#B05611',
          container: '#FDF4EC',
        },
        /** Mapped to blue scale. */
        tertiary: {
          DEFAULT: '#2364AA',
          container: '#7BA2CC',
        },
        'inverse-surface': '#0F1C2A',
        'inverse-on-surface': '#FFFFFF',
        'inverse-primary': '#F2AB74',
        separator: '#C5CDD5',
        'surface-container': {
          lowest: '#FFFFFF',
          low: '#EEF1F4',
          DEFAULT: '#EEF1F4',
          high: '#E2E7EC',
          highest: '#C5CDD5',
        },
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#EEF1F4',
        'surface-container-high': '#E2E7EC',
        'surface-container-highest': '#C5CDD5',
        'surface-bright': '#FFFFFF',
        'surface-dim': '#EEF1F4',
        'surface-variant': '#E2E7EC',
        'primary-container': '#FBE3D1',
        'primary-fixed': '#FBE3D1',
        'secondary-container': '#D3E0EE',
        'secondary-fixed': '#EDF3F8',
        'tertiary-container': '#7BA2CC',
        'tertiary-fixed': '#EDF3F8',
      },
      fontFamily: {
        sans: ['Montserrat_400Regular'],
        'sans-medium': ['Montserrat_500Medium'],
        'sans-semibold': ['Montserrat_600SemiBold'],
        'sans-bold': ['Montserrat_700Bold'],
      },
      /**
       * Product type scale (see src/theme/typography.ts).
       * Keep xs/sm/base/lg aligned with caption/secondary/body/cardTitle.
       * Named tokens: caption, body, button, card-title, section, screen.
       * Do not add fontSize key `secondary` — clashes with color `text-secondary`.
       */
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
        /** Form field values only — never use for body/button (iOS zoom). */
        input: ['16px', { lineHeight: '24px' }],
        'card-title': ['16px', { lineHeight: '24px' }],
        section: ['18px', { lineHeight: '24px' }],
        screen: ['20px', { lineHeight: '28px' }],
      },
      borderRadius: {
        sm: '0.25rem',
        DEFAULT: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '0.75rem',
        control: '8px',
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
