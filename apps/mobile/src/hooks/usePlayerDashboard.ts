import type { PlayerDashboard } from '@acc/types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getPlayerDashboard } from '@acc/api-client';
import { useAuth } from '../lib/auth-context';
import { dashboardFetchError, logFetchError } from '../lib/fetch-error';
import { canUsePlayerDashboard } from '../lib/player-dashboard-access';
import { subscribeMatchDataInvalidation } from '../lib/match-data-invalidation';
import { useUserScorerAssignedListener } from '../lib/user-socket';
import { useHomeLiveRefresh } from './useHomeLiveRefresh';

export interface UsePlayerDashboardResult {
  dashboard: PlayerDashboard | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

/** Fetches GET /player/dashboard on mount; exposes loading/error for DashboardScaffold. */
export function usePlayerDashboard(): UsePlayerDashboardResult {
  const { status, user } = useAuth();
  const [dashboard, setDashboard] = useState<PlayerDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(
    (silent: boolean) => {
      let cancelled = false;

      if (status !== 'authenticated' || !canUsePlayerDashboard(user)) {
        setDashboard(null);
        setError(null);
        setIsLoading(false);
        return () => {
          cancelled = true;
        };
      }

      if (!silent) {
        setIsLoading(true);
        setError(null);
      }
      getPlayerDashboard()
        .then((data) => {
          if (!cancelled) setDashboard(data);
        })
        .catch((err: unknown) => {
          logFetchError('Failed to load player dashboard', err);
          // Silent (live) refreshes keep the last good dashboard on screen.
          if (!cancelled && !silent) {
            setError(dashboardFetchError(err));
          }
        })
        .finally(() => {
          if (!cancelled && !silent) setIsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    },
    [status, user],
  );

  const load = useCallback(() => fetchDashboard(false), [fetchDashboard]);
  const silentRefresh = useCallback(() => {
    fetchDashboard(true);
  }, [fetchDashboard]);

  useFocusEffect(load);
  useUserScorerAssignedListener(load);
  useEffect(() => subscribeMatchDataInvalidation(silentRefresh), [silentRefresh]);
  useHomeLiveRefresh(dashboard?.liveMatches.map((m) => m.matchId) ?? [], silentRefresh);

  return { dashboard, isLoading, error, retry: load };
}
