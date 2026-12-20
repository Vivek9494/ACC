import type { TokenStorage } from '@acc/api-client';

import { getCockpitCapabilities } from './cockpit-environment';

/** Same keys as the old cockpit (mobile web build) so existing users keep their setting. */
const REMEMBER_ME_KEY = 'acc.rememberMe';
const REMEMBERED_MOBILE_KEY = 'acc.rememberedMobile';

/** The desktop app has no checkbox and always keeps its session. */
export function rememberMeAvailable(): boolean {
  return !getCockpitCapabilities().nativeWindow;
}

function persistTokens(): boolean {
  return !rememberMeAvailable() || localStorage.getItem(REMEMBER_ME_KEY) === '1';
}

/**
 * Browser: tokens live in localStorage when "Remember me" is checked, sessionStorage
 * otherwise. Reads check both, so sessions stored by the old site keep working.
 */
export const cockpitTokenStorage: TokenStorage = {
  get: async (key) => sessionStorage.getItem(key) ?? localStorage.getItem(key),
  set: async (key, value) => {
    const [keep, drop] = persistTokens()
      ? [localStorage, sessionStorage]
      : [sessionStorage, localStorage];
    keep.setItem(key, value);
    drop.removeItem(key);
  },
  clear: async (key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

export interface RememberMePreferences {
  rememberMe: boolean;
  /** 10-digit local number for the login field, when remembered. */
  mobileNumber: string | null;
}

export function loadRememberMePreferences(): RememberMePreferences {
  if (localStorage.getItem(REMEMBER_ME_KEY) !== '1') {
    return { rememberMe: false, mobileNumber: null };
  }
  const digits = localStorage.getItem(REMEMBERED_MOBILE_KEY)?.replace(/\D/g, '') ?? '';
  const local =
    digits.length === 11 && digits.startsWith('1')
      ? digits.slice(1)
      : digits.length === 10
        ? digits
        : null;
  return { rememberMe: true, mobileNumber: local };
}

/** Saved as soon as the box is toggled, so the next token write lands in the right store. */
export function saveRememberMeFlag(rememberMe: boolean): void {
  localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? '1' : '0');
  if (!rememberMe) localStorage.removeItem(REMEMBERED_MOBILE_KEY);
}

export function saveRememberedMobile(tenDigits: string): void {
  localStorage.setItem(REMEMBER_ME_KEY, '1');
  localStorage.setItem(REMEMBERED_MOBILE_KEY, tenDigits.trim());
}

/** Explicit logout drops the phone and preference (as the old site did). */
export function clearRememberMePreferences(): void {
  localStorage.removeItem(REMEMBER_ME_KEY);
  localStorage.removeItem(REMEMBERED_MOBILE_KEY);
}
