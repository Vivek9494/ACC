import { useEffect, type EffectCallback, type ReactNode } from 'react';

export const router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
  dismiss: jest.fn(),
  setParams: jest.fn(),
  canGoBack: jest.fn(() => true),
};

let searchParams: Record<string, string> = {};
const focusCallbacks = new Set<{ current: EffectCallback }>();

export function setSearchParams(params: Record<string, string>): void {
  searchParams = params;
}

/** Simulate the screen regaining focus (e.g. returning from a pushed picker route). */
export function triggerFocus(): void {
  for (const ref of focusCallbacks) {
    ref.current();
  }
}

export function resetRouterMock(): void {
  searchParams = {};
  focusCallbacks.clear();
  for (const fn of Object.values(router)) {
    fn.mockClear();
  }
}

export function useRouter(): typeof router {
  return router;
}

export function useLocalSearchParams(): Record<string, string> {
  return searchParams;
}

export function useGlobalSearchParams(): Record<string, string> {
  return searchParams;
}

export function useSegments(): string[] {
  return [];
}

export function usePathname(): string {
  return '/';
}

/** Mounted screens are focused; the callback re-runs when its identity changes, like React Navigation. */
export function useFocusEffect(callback: EffectCallback): void {
  useEffect(() => {
    const ref = { current: callback };
    focusCallbacks.add(ref);
    const cleanup = callback();
    return () => {
      focusCallbacks.delete(ref);
      if (typeof cleanup === 'function') cleanup();
    };
  }, [callback]);
}

export function Link({ children }: { children?: ReactNode }): ReactNode {
  return children ?? null;
}

export function Redirect(): null {
  return null;
}

export const Stack = Object.assign(({ children }: { children?: ReactNode }) => children ?? null, {
  Screen: () => null,
});
