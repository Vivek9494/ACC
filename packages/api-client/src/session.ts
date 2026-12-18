import type { AuthTokens, AuthUser } from '@acc/types';
import { UserRole } from '@acc/types';

import { getTokenStorage } from './config';

/**
 * Token + auth-user persistence via injected {@link TokenStorage}.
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
  return getTokenStorage().get(ACCESS_TOKEN_KEY);
}

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  const storage = getTokenStorage();
  await Promise.all([
    storage.set(ACCESS_TOKEN_KEY, tokens.accessToken),
    storage.set(REFRESH_TOKEN_KEY, tokens.refreshToken),
  ]);
}

export async function loadTokens(): Promise<AuthTokens | null> {
  const storage = getTokenStorage();
  const [accessToken, refreshToken] = await Promise.all([
    storage.get(ACCESS_TOKEN_KEY),
    storage.get(REFRESH_TOKEN_KEY),
  ]);
  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken };
}

export async function clearTokens(): Promise<void> {
  const storage = getTokenStorage();
  await Promise.all([storage.clear(ACCESS_TOKEN_KEY), storage.clear(REFRESH_TOKEN_KEY)]);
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
  await getTokenStorage().set(AUTH_USER_KEY, JSON.stringify(envelope));
}

/**
 * Restore a previously saved AuthUser. Returns null when missing, schema is old,
 * or provinceId is absent for a non-admin (forces getMe refresh).
 */
export async function loadPersistedAuthUser(): Promise<AuthUser | null> {
  const raw = await getTokenStorage().get(AUTH_USER_KEY);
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
  await getTokenStorage().clear(AUTH_USER_KEY);
}
