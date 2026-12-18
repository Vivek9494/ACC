// Platform-native modules every test gets mocked. Feature mocks (API client,
// live socket, auth, layout) are opt-in per test file — see test/mocks/.
jest.mock('expo-router', () => require('./mocks/expo-router'));
jest.mock('../src/lib/secure-storage', () => require('./mocks/secure-storage'));
jest.mock('../src/lib/push-registration', () => require('./mocks/push-registration'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// Full @acc/api-client config (identity + baseUrl + token storage) before any test imports it.
{
  const { createApiClient } = require('@acc/api-client');
  const storage = require('./mocks/secure-storage');
  createApiClient({
    appVersion: '1.1.0',
    platform: 'ios',
    baseUrl: 'http://localhost:3001',
    tokenStorage: {
      get: storage.getSecureItem,
      set: storage.setSecureItem,
      clear: storage.deleteSecureItem,
    },
    isDev: true,
  });
}
