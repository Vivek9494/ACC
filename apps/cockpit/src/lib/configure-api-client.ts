/**
 * Boots `@acc/api-client` for the cockpit. Import before any API / session / socket usage
 * (see `app/_layout.tsx`). Token storage follows "Remember me" (see `remember-me.ts`).
 */
import { createApiClient } from '@acc/api-client';

import appJson from '../../app.json';
import { resolveApiBaseUrl } from './api-base-url';
import { getCockpitCapabilities } from './cockpit-environment';
import { cockpitTokenStorage } from './remember-me';

export const APP_VERSION = appJson.expo.version;

createApiClient({
  appVersion: APP_VERSION,
  platform: getCockpitCapabilities().nativeWindow ? 'electron' : 'web',
  baseUrl: resolveApiBaseUrl(),
  tokenStorage: cockpitTokenStorage,
  isDev: __DEV__,
});
