/**
 * iOS Keychain accessibility for background geofence auth.
 * setup.ts mocks this module globally — unmock so we exercise the real file.
 */
jest.unmock('./secure-storage');

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import {
  migrateSecureStoreForBackgroundAccess,
  setSecureItem,
} from './secure-storage';

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 'AFTER_FIRST_UNLOCK',
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

describe('secure-storage iOS AFTER_FIRST_UNLOCK', () => {
  const getItemAsync = SecureStore.getItemAsync as jest.Mock;
  const setItemAsync = SecureStore.setItemAsync as jest.Mock;
  const deleteItemAsync = SecureStore.deleteItemAsync as jest.Mock;

  beforeEach(() => {
    getItemAsync.mockReset();
    setItemAsync.mockReset().mockResolvedValue(undefined);
    deleteItemAsync.mockReset().mockResolvedValue(undefined);
    expect(Platform.OS).toBe('ios');
  });

  it('setSecureItem writes with AFTER_FIRST_UNLOCK', async () => {
    await setSecureItem('acc.accessToken', 'tok');

    expect(setItemAsync).toHaveBeenCalledWith('acc.accessToken', 'tok', {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
  });

  it('migrate delete+rewrites auth keys once then no-ops', async () => {
    getItemAsync.mockImplementation(async (key: string) => {
      if (key === 'acc.secureStore.afterFirstUnlock.v1') return null;
      if (key === 'acc.accessToken') return 'access';
      if (key === 'acc.refreshToken') return 'refresh';
      return null;
    });

    await migrateSecureStoreForBackgroundAccess();

    expect(deleteItemAsync).toHaveBeenCalledWith('acc.accessToken');
    expect(setItemAsync).toHaveBeenCalledWith('acc.accessToken', 'access', {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
    expect(deleteItemAsync).toHaveBeenCalledWith('acc.refreshToken');
    expect(setItemAsync).toHaveBeenCalledWith('acc.refreshToken', 'refresh', {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
    expect(setItemAsync).toHaveBeenCalledWith('acc.secureStore.afterFirstUnlock.v1', '1', {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });

    getItemAsync.mockResolvedValue('1');
    setItemAsync.mockClear();
    deleteItemAsync.mockClear();
    await migrateSecureStoreForBackgroundAccess();
    expect(setItemAsync).not.toHaveBeenCalled();
    expect(deleteItemAsync).not.toHaveBeenCalled();
  });
});
