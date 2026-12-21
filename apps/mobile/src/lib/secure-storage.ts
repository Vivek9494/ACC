import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Key-value persistence: Keychain/Keystore on native, localStorage on web.
 * Auth v1 on web (local dev) uses localStorage (not httpOnly cookies).
 *
 * iOS: AFTER_FIRST_UNLOCK so background geofence can read tokens while locked
 * (default WHEN_UNLOCKED cannot). Migrate existing items once on launch.
 */

/** Must match `@acc/api-client` session keys — background punch needs these while locked. */
const AUTH_KEYS_FOR_BACKGROUND = [
  'acc.accessToken',
  'acc.refreshToken',
  'acc.authUser',
] as const;

const MIGRATION_FLAG_KEY = 'acc.secureStore.afterFirstUnlock.v1';

const iosAccessible =
  Platform.OS === 'ios'
    ? { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }
    : undefined;

async function webGet(key: string): Promise<string | null> {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  return localStorage.getItem(key);
}

async function webSet(key: string, value: string): Promise<void> {
  if (typeof localStorage === 'undefined') {
    return;
  }
  localStorage.setItem(key, value);
}

async function webDelete(key: string): Promise<void> {
  if (typeof localStorage === 'undefined') {
    return;
  }
  localStorage.removeItem(key);
}

export async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webGet(key);
  }
  return SecureStore.getItemAsync(key);
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await webSet(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, iosAccessible);
}

export async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await webDelete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/**
 * Re-write auth Keychain items with AFTER_FIRST_UNLOCK so a locked-phone
 * geofence enter can still load the access token. Idempotent via flag.
 */
export async function migrateSecureStoreForBackgroundAccess(): Promise<void> {
  if (Platform.OS !== 'ios') {
    return;
  }
  const done = await SecureStore.getItemAsync(MIGRATION_FLAG_KEY);
  if (done === '1') {
    return;
  }
  for (const key of AUTH_KEYS_FOR_BACKGROUND) {
    const value = await SecureStore.getItemAsync(key);
    if (value != null) {
      // Delete + set: Keychain updates often keep the old accessibility class.
      await SecureStore.deleteItemAsync(key);
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
      });
    }
  }
  await SecureStore.setItemAsync(MIGRATION_FLAG_KEY, '1', {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
}
