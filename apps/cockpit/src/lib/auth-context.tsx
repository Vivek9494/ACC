import type { AuthResponse, AuthUser, LoginRequest } from '@acc/types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import {
  clearPersistedAuthUser,
  clearTokens,
  getMe,
  isSessionExpiredError,
  loadPersistedAuthUser,
  loadTokens,
  login as apiLogin,
  logout as apiLogout,
  savePersistedAuthUser,
  saveTokens,
  setAuthToken,
  setUnauthorizedHandler,
} from '@acc/api-client';

import { clearRememberMePreferences } from './remember-me';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  signIn: (credentials: LoginRequest) => Promise<void>;
  signOut: () => Promise<void>;
  /** Clears the forced password-change gate after a successful password update. */
  clearMustChangePassword: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }): ReactElement {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  const activate = useCallback(async (next: AuthUser) => {
    setUser(next);
    await savePersistedAuthUser(next);
    setStatus('authenticated');
  }, []);

  const clearSession = useCallback(async () => {
    await clearTokens();
    await clearPersistedAuthUser();
    setAuthToken(null);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const clearMustChangePassword = useCallback(() => {
    setUser((prev) => {
      if (!prev) {
        return prev;
      }
      const next: AuthUser = { ...prev, mustChangePassword: undefined };
      void savePersistedAuthUser(next);
      return next;
    });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      // Best-effort server invalidation; always clear local session.
    }
    clearRememberMePreferences();
    await clearSession();
  }, [clearSession]);

  const signIn = useCallback(
    async (credentials: LoginRequest) => {
      const response: AuthResponse = await apiLogin(credentials);
      await saveTokens(response.tokens);
      setAuthToken(response.tokens.accessToken);
      await activate(response.user);
    },
    [activate],
  );

  // Restore tokens, then confirm the session with getMe (a newer login elsewhere revokes it).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const tokens = await loadTokens();
      if (!tokens) {
        if (!cancelled) setStatus('unauthenticated');
        return;
      }
      setAuthToken(tokens.accessToken);
      const cached = await loadPersistedAuthUser();
      try {
        const me = await getMe();
        if (!cancelled) await activate(me);
      } catch (err) {
        if (cancelled) return;
        // Transient network failure: keep a cached session; anything else signs out.
        if (cached && !isSessionExpiredError(err)) {
          setUser(cached);
          setStatus('authenticated');
          return;
        }
        await clearSession();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activate, clearSession]);

  // Refresh failure or tokenVersion mismatch (signed in on another device) drops the session.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, signOut, clearMustChangePassword }),
    [status, user, signIn, signOut, clearMustChangePassword],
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
