/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/test/setup.ts'],
  testMatch: ['<rootDir>/test/**/*.test.ts?(x)', '<rootDir>/src/**/*.test.ts?(x)'],
  moduleNameMapper: {
    // Read shared packages from source so tests never run against a stale dist build.
    '^@acc/types$': '<rootDir>/../../packages/types/src/index.ts',
    '^@acc/api-client$': '<rootDir>/../../packages/api-client/src/index.ts',
    '^@acc/scoring$': '<rootDir>/../../packages/scoring/src/index.ts',
    '^@acc/ui$': '<rootDir>/../../packages/ui/src/index.ts',
    '^@acc/ui/(.*)$': '<rootDir>/../../packages/ui/src/$1',
    '^@acc/scoring-ui$': '<rootDir>/../../packages/scoring-ui/src/index.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // pnpm nests real packages under node_modules/.pnpm/<pkg>/node_modules/<pkg>.
  transformIgnorePatterns: [
    'node_modules/(?!\\.pnpm|((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@gorhom/.*|nativewind|react-native-css-interop)',
  ],
};
