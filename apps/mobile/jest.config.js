const moduleNameMapper = {
  // Read shared packages from source so tests never run against a stale dist build.
  '^@acc/types$': '<rootDir>/../../packages/types/src/index.ts',
  '^@acc/api-client$': '<rootDir>/../../packages/api-client/src/index.ts',
  '^@acc/scoring$': '<rootDir>/../../packages/scoring/src/index.ts',
  // Test-only helpers (fake scoring server, api-client mock); never in the app bundle.
  '^@acc/scoring/testing/(.*)$': '<rootDir>/../../packages/scoring/testing/$1',
  '^@acc/ui$': '<rootDir>/../../packages/ui/src/index.ts',
  '^@acc/ui/(.*)$': '<rootDir>/../../packages/ui/src/$1',
  '^@acc/scoring-ui$': '<rootDir>/../../packages/scoring-ui/src/index.ts',
  '^@/(.*)$': '<rootDir>/src/$1',
};

// pnpm nests real packages under node_modules/.pnpm/<pkg>/node_modules/<pkg>.
const transformIgnorePatterns = [
  'node_modules/(?!\\.pnpm|((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@gorhom/.*|nativewind|react-native-css-interop)',
];

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'native',
      preset: 'jest-expo',
      setupFiles: ['<rootDir>/test/setup.ts'],
      testMatch: ['<rootDir>/test/**/*.test.ts?(x)', '<rootDir>/src/**/*.test.ts?(x)'],
      testPathIgnorePatterns: ['\\.web\\.test\\.tsx?$'],
      moduleNameMapper,
      transformIgnorePatterns,
    },
    {
      // react-native-web in jsdom: real DOM focus and key events (user-event).
      displayName: 'web',
      preset: 'jest-expo/web',
      setupFiles: ['<rootDir>/test/setup.web.ts'],
      testMatch: ['<rootDir>/test/**/*.web.test.ts?(x)'],
      moduleNameMapper,
      transformIgnorePatterns,
    },
  ],
};
