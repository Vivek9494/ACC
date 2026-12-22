import { createApiClient } from '@acc/api-client';

// Platform-native modules every test gets mocked. Feature mocks (API client, auth)
// are opt-in per test file — see test/mocks/.
jest.mock('expo-router', () => jest.requireActual('./mocks/expo-router'));
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual<{ default: unknown }>('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// The cockpit card grid measures the DOM; native tests just render the cards in order.
jest.mock('react-grid-layout', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));

// Full @acc/api-client config (identity + baseUrl + token storage) before any test imports it.
{
  const store = new Map<string, string>();
  createApiClient({
    appVersion: '1.1.0',
    platform: 'web',
    baseUrl: 'http://localhost:3001',
    tokenStorage: {
      get: async (key: string) => store.get(key) ?? null,
      set: async (key: string, value: string) => void store.set(key, value),
      clear: async (key: string) => void store.delete(key),
    },
    isDev: true,
  });
}
