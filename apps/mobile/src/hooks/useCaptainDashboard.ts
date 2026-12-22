import type { CaptainDashboard } from '@acc/types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getCaptainDashboard } from '@acc/api-client';
import { useAuth } from '../lib/auth-context';
import { canUseCaptainDashboard } from '../lib/captain-dashboard-access';
import {
  subscribeHomeDashboardRefresh,
  subscribePendingManOfMatchCleared,
} from '../lib/dashboard-refresh';
import { dashboardFetchError, logFetchError } from '../lib/fetch-error';
import { subscribeMatchDataInvalidation } from '../lib/match-data-invalidation';
import { useHomeLiveRefresh } from './useHomeLiveRefresh';
import { useUserScorerAssignedListener } from '../lib/user-socket';

export interface UseCaptainDashboardResult {
  dashboard: CaptainDashboard | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

/** Fetches GET /captain/dashboard on mount; exposes loading/error for DashboardScaffold. */
export function useCaptainDashboard(): UseCaptainDashboardResult {
  const { status, user } = useAuth();
  const [dashboard, setDashboard] = useState<CaptainDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(
    async (options?: { silent?: boolean }): Promise<void> => {
      const silent = options?.silent === true;

      if (status !== 'authenticated' || !canUseCaptainDashboard(user)) {
        setDashboard(null);
        setError(null);
        setIsLoading(false);
        return;
      }

      if (!silent) {
        setIsLoading(true);
      }
      setError(null);
      try {
        const data = await getCaptainDashboard();
        setDashboard(data);
      } catch (err: unknown) {
        logFetchError('Failed to load captain dashboard', err);
        setError(dashboardFetchError(err));
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [status, user],
  );

  const silentRefresh = useCallback(() => {
    void fetchDashboard({ silent: true });
  }, [fetchDashboard]);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
    }, [fetchDashboard]),
  );
  useUserScorerAssignedListener(silentRefresh);
  useHomeLiveRefresh(dashboard?.liveMatches.map((m) => m.matchId) ?? [], silentRefresh);
  useEffect(() => subscribeMatchDataInvalidation(silentRefresh), [silentRefresh]);
  useEffect(
    () => subscribeHomeDashboardRefresh(() => fetchDashboard({ silent: true })),
    [fetchDashboard],
  );
  useEffect(
    () =>
      subscribePendingManOfMatchCleared((matchId) => {
        setDashboard((prev) => {
          if (!prev || prev.pendingManOfMatch?.matchId !== matchId) {
            return prev;
          }
          return { ...prev, pendingManOfMatch: null };
        });
      }),
    [],
  );

  return { dashboard, isLoading, error, retry: () => void fetchDashboard() };
}
