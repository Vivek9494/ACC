/** @type {import('tailwindcss').Config} */
module.exports = {
  // Shared RN packages ship source with NativeWind classes; without these globs their classes are purged.
  content: [
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
    '../../packages/scoring-ui/src/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset'), require('@acc/theme/tailwind-preset')],
  plugins: [],
};
