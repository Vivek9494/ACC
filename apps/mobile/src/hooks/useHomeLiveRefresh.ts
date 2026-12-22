import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { useLiveMatchesChanged } from '@acc/api-client';

/**
 * Keeps a Home dashboard's Live section current while the screen is focused:
 * silent refetch on each pushed live-score change (same `/live` socket as the
 * Scorecard) and when the app returns to the foreground.
 */
export function useHomeLiveRefresh(
  liveMatchIds: readonly string[],
  refresh: () => void,
): void {
  const focused = useIsFocused();
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useLiveMatchesChanged(liveMatchIds, focused, () => refreshRef.current());

  useEffect(() => {
    if (!focused) {
      return;
    }
    let previous: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      if (previous !== 'active' && next === 'active') {
        refreshRef.current();
      }
      previous = next;
    });
    return () => subscription.remove();
  }, [focused]);
}
