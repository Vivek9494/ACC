/**
 * Boots `@acc/api-client` with mobile/Expo platform adapters.
 * Import this module before any API / session / socket usage (see `app/_layout.tsx`).
 */
import { createApiClient, type AppPlatform } from '@acc/api-client';
import { Platform } from 'react-native';

import appJson from '../../app.json';
import { hasAscObsBridge } from './asc-broadcast-bridge';
import { resolveApiBaseUrl } from './api-base-url';
import {
  deleteSecureItem,
  getSecureItem,
  migrateSecureStoreForBackgroundAccess,
  setSecureItem,
} from './secure-storage';

function resolveAppPlatform(): AppPlatform {
  if (Platform.OS === 'web' && hasAscObsBridge()) return 'electron';
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'web';
}

/** Same Expo `version` as cockpit/web — they share this app config. */
export const APP_VERSION = appJson.expo.version;

createApiClient({
  appVersion: APP_VERSION,
  platform: resolveAppPlatform(),
  baseUrl: resolveApiBaseUrl(),
  tokenStorage: {
    get: getSecureItem,
    set: setSecureItem,
    clear: deleteSecureItem,
  },
  isDev: __DEV__,
});

// Existing WHEN_UNLOCKED tokens → AFTER_FIRST_UNLOCK (locked-phone geofence).
void migrateSecureStoreForBackgroundAccess();
