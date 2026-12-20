/**
 * Boots `@acc/api-client` for the cockpit. Import before any API / session / socket usage
 * (see `app/_layout.tsx`). Tokens live in localStorage (auth v1 on desktop web).
 */
import { createApiClient } from '@acc/api-client';

import appJson from '../../app.json';
import { resolveApiBaseUrl } from './api-base-url';
import { getCockpitCapabilities } from './cockpit-environment';

export const APP_VERSION = appJson.expo.version;

createApiClient({
  appVersion: APP_VERSION,
  platform: getCockpitCapabilities().nativeWindow ? 'electron' : 'web',
  baseUrl: resolveApiBaseUrl(),
  tokenStorage: {
    get: async (key) => localStorage.getItem(key),
    set: async (key, value) => localStorage.setItem(key, value),
    clear: async (key) => localStorage.removeItem(key),
  },
  isDev: __DEV__,
});
