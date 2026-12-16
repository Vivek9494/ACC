import type { AuthUser } from '@acc/types';
import {
  useFocusEffect,
  usePathname,
  useRootNavigationState,
  useRouter,
  type Href,
} from 'expo-router';
import { useCallback, useRef } from 'react';

import { normalizeRoutePath } from './role-tab-navigation';
import { tournamentDetailHref } from './tournament-detail-route';

const NAV_LOCK_FALLBACK_MS = 600;

/** Header / settings destinations that may already sit lower in the stack. */
const SINGLETON_LEAF_NAMES = new Set([
  'birthdays',
  'edit-profile',
  'change-password',
  'settings',
  'broadcast',
  'login',
]);

export type SafeHref =
  | string
  | {
      pathname: string;
      params?: Record<string, string | undefined>;
    };

function leafRouteName(path: string): string {
  const parts = normalizeRoutePath(path).split('/').filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

/** Walk React Navigation state looking for a route whose name matches. */
function historyContainsRouteName(state: unknown, name: string): boolean {
  if (!state || typeof state !== 'object') {
    return false;
  }
  const s = state as { routes?: ReadonlyArray<{ name?: string; state?: unknown }> };
  if (!Array.isArray(s.routes)) {
    return false;
  }
  for (const route of s.routes) {
    if (route.name === name) {
      return true;
    }
    if (historyContainsRouteName(route.state, name)) {
      return true;
    }
  }
  return false;
}

function isBlankOrRoot(path: string): boolean {
  return path.length === 0 || path === '/' || path === '[object Object]';
}

/**
 * Resolve an href to a concrete pathname (params substituted).
 * Returns null when the target cannot be navigated safely.
 */
export function resolveSafeHrefPath(href: SafeHref): string | null {
  if (typeof href === 'string') {
    const path = normalizeRoutePath(href.trim());
    if (isBlankOrRoot(path)) {
      return null;
    }
    // Unfilled dynamic segments in a bare string are not a real target.
    if (/\[[^\]]+\]/.test(path)) {
      return null;
    }
    return path;
  }

  if (href == null || typeof href !== 'object') {
    return null;
  }

  const pathname = typeof href.pathname === 'string' ? href.pathname.trim() : '';
  if (!pathname) {
    return null;
  }

  let path = pathname;
  const params = href.params ?? {};
  for (const [key, raw] of Object.entries(params)) {
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) {
      continue;
    }
    path = path.split(`[${key}]`).join(value);
  }

  path = normalizeRoutePath(path);
  if (isBlankOrRoot(path) || /\[[^\]]+\]/.test(path)) {
    return null;
  }
  return path;
}

export function isPathCurrent(pathname: string, href: SafeHref): boolean {
  const resolved = resolveSafeHrefPath(href);
  if (resolved == null) {
    return false;
  }
  return normalizeRoutePath(pathname) === resolved;
}

function isSingletonPath(resolvedPath: string): boolean {
  return SINGLETON_LEAF_NAMES.has(leafRouteName(resolvedPath));
}

function toRouterHref(href: SafeHref, resolvedPath: string): Href {
  if (typeof href === 'string') {
    return resolvedPath as Href;
  }
  // Prefer the typed object form so Expo fills dynamic segments correctly.
  return {
    pathname: href.pathname,
    params: Object.fromEntries(
      Object.entries(href.params ?? {}).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0,
      ),
    ),
  } as Href;
}

function logSafeNav(
  branch: string,
  details: Record<string, unknown>,
): void {
  if (__DEV__) {
    console.log('[safeNavigate]', branch, details);
  }
}

export interface SafeNavigate {
  safePush: (href: SafeHref) => boolean;
  runGuarded: (action: () => void) => boolean;
  isCurrentRoute: (href: SafeHref) => boolean;
  pathname: string;
}

/**
 * Safe stack navigation for header icons and list cards:
 * - no-op when already on the resolved target route
 * - single-flight lock (unlock on next focus or ~600ms fallback)
 * - dismissTo only for singleton pages (Birthday, Profile, …)
 * - detail pages (tournament / match / …) always push (still locked)
 * - never navigates to "/" or an unresolvable href
 */
export function useSafeNavigate(): SafeNavigate {
  const router = useRouter();
  const pathname = usePathname();
  const rootState = useRootNavigationState();
  const lockedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unlock = useCallback(() => {
    lockedRef.current = false;
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const lock = useCallback(() => {
    lockedRef.current = true;
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      logSafeNav('unlock-timeout', { pathname });
      unlock();
    }, NAV_LOCK_FALLBACK_MS);
  }, [pathname, unlock]);

  useFocusEffect(
    useCallback(() => {
      unlock();
      return () => {
        // Keep the lock across blur so mid-transition double-taps stay blocked;
        // the destination focus (or timeout) clears it.
      };
    }, [unlock]),
  );

  const runGuarded = useCallback(
    (action: () => void): boolean => {
      if (lockedRef.current) {
        logSafeNav('skip-locked', { pathname });
        return false;
      }
      lock();
      action();
      return true;
    },
    [lock, pathname],
  );

  const safePush = useCallback(
    (href: SafeHref): boolean => {
      const resolved = resolveSafeHrefPath(href);
      if (resolved == null) {
        logSafeNav('skip-unresolved', {
          href,
          currentPathname: pathname,
        });
        if (__DEV__) {
          console.warn('[safeNavigate] Refusing to navigate — href could not be resolved', href);
        }
        return false;
      }

      if (normalizeRoutePath(pathname) === resolved) {
        logSafeNav('skip-same-route', {
          target: resolved,
          currentPathname: pathname,
        });
        return false;
      }

      if (lockedRef.current) {
        logSafeNav('skip-locked', {
          target: resolved,
          currentPathname: pathname,
        });
        return false;
      }

      lock();

      const routerHref = toRouterHref(href, resolved);
      const singleton = isSingletonPath(resolved);
      const leaf = leafRouteName(resolved);
      // Expo dynamic screens are named `[id]` etc.; only trust leaf match for singletons.
      const existsInStack =
        singleton && historyContainsRouteName(rootState, leaf);

      if (existsInStack && router.canDismiss()) {
        logSafeNav('dismissTo', {
          target: resolved,
          currentPathname: pathname,
          leaf,
        });
        router.dismissTo(routerHref);
      } else {
        logSafeNav('push', {
          target: resolved,
          currentPathname: pathname,
          singleton,
        });
        router.push(routerHref);
      }
      return true;
    },
    [lock, pathname, rootState, router],
  );

  const isCurrentRoute = useCallback(
    (href: SafeHref) => isPathCurrent(pathname, href),
    [pathname],
  );

  return { safePush, runGuarded, isCurrentRoute, pathname };
}

/** Safe open for tournament cards (Home dashboard + lists). */
export function useTournamentDetailPress(
  user: AuthUser | null | undefined,
): (tournamentId: string) => void {
  const { safePush } = useSafeNavigate();
  return useCallback(
    (tournamentId: string) => {
      const id = tournamentId.trim();
      if (!id) {
        if (__DEV__) {
          console.warn('[tournament] Missing tournament id on card tap');
        }
        return;
      }
      if (__DEV__) {
        console.log('[tournament] card tap', { id });
      }
      if (user) {
        safePush(tournamentDetailHref(user, id));
        return;
      }
      safePush({ pathname: '/tournaments/[id]', params: { id } });
    },
    [safePush, user],
  );
}
