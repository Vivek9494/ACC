import type { AuthResponse, AuthUser, LoginRequest, ProfileDetail, SignupRequest } from '@acc/types';
import { UserRole } from '@acc/types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  clearPersistedAuthUser,
  clearTokens,
  getMe,
  getProfile,
  isSessionExpiredError,
  loadPersistedAuthUser,
  loadTokens,
  login as apiLogin,
  logout as apiLogout,
  savePersistedAuthUser,
  saveTokens,
  setAuthToken,
  setUnauthorizedHandler,
  signup as apiSignup,
} from '@acc/api-client';
import { Platform } from 'react-native';

import { clearRememberMePreferences } from './remember-me';

/** Native-only push; web/cockpit never loads push-registration. */
async function registerDeviceForPush(): Promise<void> {
  if (Platform.OS === 'web') return;
  const m = await import('./push-registration');
  await m.registerDeviceForPush();
}

async function unregisterDeviceForPush(): Promise<void> {
  if (Platform.OS === 'web') return;
  const m = await import('./push-registration');
  await m.unregisterDeviceForPush();
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

/** Optional post-signup work (e.g. profile photo) before the app treats the session as active. */
export interface RegisterOptions {
  /**
   * Runs after tokens are saved (API calls are authenticated) but BEFORE
   * `status` becomes `authenticated` — so the root redirect to home waits.
   * On failure, signup still completes with the original signup user payload.
   */
  beforeActivate?: () => Promise<void>;
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  /** False until cold-start bootstrap finishes (getMe attempted). */
  isAuthReady: boolean;
  /** Alias for `status === 'loading'`. */
  isLoading: boolean;
  /**
   * True when the in-memory user came from a successful getMe/login this session.
   * False when falling back to a persisted cache after a network failure.
   */
  userFromServer: boolean;
  /** Resolves when cold-start auth is ready (or immediately if already ready). */
  whenAuthReady: () => Promise<void>;
  signIn: (credentials: LoginRequest) => Promise<void>;
  register: (payload: SignupRequest, options?: RegisterOptions) => Promise<void>;
  signOut: () => Promise<void>;
  /** Clears persisted tokens and local auth state without calling the logout API. */
  endSession: () => Promise<void>;
  /** Removes stored tokens only — keeps status authenticated (e.g. post password-change dialog). */
  clearCredentials: () => Promise<void>;
  /** Drops user/auth status after credentials are already cleared. */
  markUnauthenticated: () => void;
  /** Merge profile fields into the in-memory user after a successful profile save. */
  applyProfileUpdate: (profile: ProfileDetail) => void;
  /** Re-fetch /auth/me so profilePhotoUrl is a freshly signed read URL; persists the result. */
  refreshUser: () => Promise<void>;
  /** Clears the forced password-change gate after a successful password update. */
  clearMustChangePassword: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function logAuthUser(label: string, user: AuthUser | null): void {
  if (!__DEV__) {
    return;
  }
  console.log(`[auth] ${label}`, {
    id: user?.id ?? null,
    role: user?.role ?? null,
    provinceId: user?.provinceId ?? null,
    provinceName: user?.provinceName ?? null,
  });
}

/**
 * Production /auth/me may omit province until that API is deployed.
 * Profile already returns center → province — backfill when AuthUser lacks it.
 */
async function enrichAuthUserProvince(user: AuthUser): Promise<AuthUser> {
  if (user.provinceId || user.role === UserRole.Admin) {
    return user;
  }
  try {
    const profile = await getProfile();
    if (!profile.provinceId) {
      return user;
    }
    const enriched: AuthUser = {
      ...user,
      centerId: profile.centerId || user.centerId,
      provinceId: profile.provinceId,
      provinceName: profile.provinceName,
    };
    logAuthUser('enriched province from profile', enriched);
    return enriched;
  } catch (err) {
    if (__DEV__) {
      console.warn('[auth] profile province backfill failed', err);
    }
    return user;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userFromServer, setUserFromServer] = useState(false);
  const readyWaitersRef = useRef<Array<() => void>>([]);

  const resolveReadyWaiters = useCallback(() => {
    const waiters = readyWaitersRef.current;
    readyWaitersRef.current = [];
    for (const resolve of waiters) {
      resolve();
    }
  }, []);

  const persistUser = useCallback(async (next: AuthUser) => {
    setUser(next);
    await savePersistedAuthUser(next);
  }, []);

  const applySession = useCallback(
    async (response: AuthResponse) => {
      setAuthToken(response.tokens.accessToken);
      const sessionUser = await enrichAuthUserProvince(response.user);
      await persistUser(sessionUser);
      setUserFromServer(true);
      setStatus('authenticated');
      // Best-effort push registration; never blocks the auth flow.
      void registerDeviceForPush();
    },
    [persistUser],
  );

  const clearSession = useCallback(async () => {
    await clearTokens();
    await clearPersistedAuthUser();
    setAuthToken(null);
    setUser(null);
    setUserFromServer(false);
    setStatus('unauthenticated');
  }, []);

  const clearCredentials = useCallback(async () => {
    await clearTokens();
    await clearPersistedAuthUser();
    setAuthToken(null);
  }, []);

  const markUnauthenticated = useCallback(() => {
    setUser(null);
    setUserFromServer(false);
    setStatus('unauthenticated');
  }, []);

  const applyProfileUpdate = useCallback((profile: ProfileDetail) => {
    setUser((prev) => {
      if (!prev) {
        return prev;
      }
      const next: AuthUser = {
        ...prev,
        firstName: profile.firstName,
        lastName: profile.lastName,
        mobileNumber: profile.mobileNumber,
        email: profile.email,
        centerId: profile.centerId,
        provinceId: profile.provinceId,
        provinceName: profile.provinceName,
        jerseyNumber: profile.jerseyNumber,
        profilePhotoUrl: profile.profilePhotoUrl,
      };
      void savePersistedAuthUser(next);
      return next;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await getMe();
    logAuthUser('refreshUser getMe', me);
    const enriched = await enrichAuthUserProvince(me);
    await persistUser(enriched);
    setUserFromServer(true);
    setStatus('authenticated');
  }, [persistUser]);

  const clearMustChangePassword = useCallback(() => {
    setUser((prev) => {
      if (!prev) {
        return prev;
      }
      const { mustChangePassword: _removed, ...rest } = prev;
      void savePersistedAuthUser(rest);
      return rest;
    });
  }, []);

  const signOut = useCallback(async () => {
    await unregisterDeviceForPush();
    try {
      await apiLogout();
    } catch {
      // Best-effort server invalidation; always clear local session.
    }
    await clearRememberMePreferences();
    await clearSession();
  }, [clearSession]);

  const signIn = useCallback(
    async (credentials: LoginRequest) => {
      const response = await apiLogin(credentials);
      await saveTokens(response.tokens);
      await applySession(response);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: SignupRequest, options?: RegisterOptions) => {
      const response = await apiSignup(payload);
      await saveTokens(response.tokens);
      // Token only — do not flip status to authenticated yet, or the root
      // navigator redirects to the dashboard before optional hydrate (photo) finishes.
      setAuthToken(response.tokens.accessToken);

      let sessionUser = response.user;
      if (options?.beforeActivate) {
        await options.beforeActivate();
        try {
          sessionUser = await getMe();
        } catch (err) {
          if (__DEV__) {
            console.warn('[auth] signup getMe after beforeActivate failed; using signup user', err);
          }
        }
      }

      sessionUser = await enrichAuthUserProvince(sessionUser);
      await persistUser(sessionUser);
      setUserFromServer(true);
      setStatus('authenticated');
      void registerDeviceForPush();
    },
    [persistUser],
  );

  // Restore tokens (+ optional cached user), then always refresh via getMe before ready.
  useEffect(() => {
    let cancelled = false;

    async function bootstrap(): Promise<void> {
      const tokens = await loadTokens();
      if (!tokens) {
        if (!cancelled) {
          setStatus('unauthenticated');
          setUserFromServer(false);
        }
        return;
      }

      const cached = await loadPersistedAuthUser();
      logAuthUser('restored from storage', cached);
      setAuthToken(tokens.accessToken);
      if (cached && !cancelled) {
        // Optimistic UI (role / + button) while getMe runs; app stays not-ready.
        setUser(cached);
        setUserFromServer(false);
      }

      try {
        const me = await getMe();
        if (cancelled) {
          return;
        }
        logAuthUser('after getMe', me);
        const enriched = await enrichAuthUserProvince(me);
        if (cancelled) {
          return;
        }
        await persistUser(enriched);
        setUserFromServer(true);
        setStatus('authenticated');
        void registerDeviceForPush();
      } catch (err) {
        if (cancelled) {
          return;
        }
        if (isSessionExpiredError(err)) {
          await clearSession();
          return;
        }
        // Network / transient: keep tokens + usable cache so airplane reopen stays signed in.
        if (cached) {
          setUser(cached);
          setUserFromServer(false);
          setStatus('authenticated');
          return;
        }
        await clearSession();
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [clearSession, persistUser]);

  // When refresh fails or tokenVersion mismatches, drop the session locally.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (status !== 'loading') {
      resolveReadyWaiters();
    }
  }, [status, resolveReadyWaiters]);

  const whenAuthReady = useCallback((): Promise<void> => {
    if (status !== 'loading') {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      readyWaitersRef.current.push(resolve);
    });
  }, [status]);

  const isAuthReady = status !== 'loading';
  const isLoading = status === 'loading';

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isAuthReady,
      isLoading,
      userFromServer,
      whenAuthReady,
      signIn,
      register,
      signOut,
      endSession: clearSession,
      clearCredentials,
      markUnauthenticated,
      applyProfileUpdate,
      refreshUser,
      clearMustChangePassword,
    }),
    [
      status,
      user,
      isAuthReady,
      isLoading,
      userFromServer,
      whenAuthReady,
      signIn,
      register,
      signOut,
      clearSession,
      clearCredentials,
      markUnauthenticated,
      applyProfileUpdate,
      refreshUser,
      clearMustChangePassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
