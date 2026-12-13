import type { AuthTokens, AuthUser } from '@acc/types';
import { UserRole } from '@acc/types';

import { deleteSecureItem, getSecureItem, setSecureItem } from './secure-storage';

/**
 * Token + auth-user persistence — SecureStore on native, localStorage on web (auth v1).
 */

const ACCESS_TOKEN_KEY = 'acc.accessToken';
const REFRESH_TOKEN_KEY = 'acc.refreshToken';
const AUTH_USER_KEY = 'acc.authUser';

/** Bump when AuthUser shape used by cold-start cache must be discarded. */
export const AUTH_USER_VERSION = 2;

type PersistedAuthUserEnvelope = {
  version: number;
  user: AuthUser;
};

export async function loadAccessToken(): Promise<string | null> {
  return getSecureItem(ACCESS_TOKEN_KEY);
}

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  await Promise.all([
    setSecureItem(ACCESS_TOKEN_KEY, tokens.accessToken),
    setSecureItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
  ]);
}

export async function loadTokens(): Promise<AuthTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    getSecureItem(ACCESS_TOKEN_KEY),
    getSecureItem(REFRESH_TOKEN_KEY),
  ]);
  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken };
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    deleteSecureItem(ACCESS_TOKEN_KEY),
    deleteSecureItem(REFRESH_TOKEN_KEY),
  ]);
}

function isUsableCachedAuthUser(user: AuthUser): boolean {
  if (!user?.id || !user.role) {
    return false;
  }
  // Admins may legitimately lack a province; everyone else needs one in cache.
  if (user.role === UserRole.Admin) {
    return true;
  }
  return Boolean(user.provinceId);
}

/** Persist AuthUser for cold-start UI; discarded when version/province is stale. */
export async function savePersistedAuthUser(user: AuthUser): Promise<void> {
  const envelope: PersistedAuthUserEnvelope = {
    version: AUTH_USER_VERSION,
    user,
  };
  await setSecureItem(AUTH_USER_KEY, JSON.stringify(envelope));
}

/**
 * Restore a previously saved AuthUser. Returns null when missing, schema is old,
 * or provinceId is absent for a non-admin (forces getMe refresh).
 */
export async function loadPersistedAuthUser(): Promise<AuthUser | null> {
  const raw = await getSecureItem(AUTH_USER_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as PersistedAuthUserEnvelope;
    if (parsed.version !== AUTH_USER_VERSION || !parsed.user) {
      await clearPersistedAuthUser();
      return null;
    }
    if (!isUsableCachedAuthUser(parsed.user)) {
      await clearPersistedAuthUser();
      return null;
    }
    return parsed.user;
  } catch {
    await clearPersistedAuthUser();
    return null;
  }
}

export async function clearPersistedAuthUser(): Promise<void> {
  await deleteSecureItem(AUTH_USER_KEY);
}
