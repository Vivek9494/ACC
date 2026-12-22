import type { CenterSevakDashboard } from '@acc/types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getCenterSevakDashboard } from '@acc/api-client';
import {
  subscribeHomeDashboardRefresh,
  subscribePendingManOfMatchCleared,
} from '../lib/dashboard-refresh';
import { dashboardFetchError, logFetchError } from '../lib/fetch-error';
import { subscribeMatchDataInvalidation } from '../lib/match-data-invalidation';
import { useHomeLiveRefresh } from './useHomeLiveRefresh';

export interface UseCenterSevakDashboardResult {
  dashboard: CenterSevakDashboard | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

/** Fetches GET /center-sevak/dashboard; refreshes on focus and MoM/match invalidation. */
export function useCenterSevakDashboard(): UseCenterSevakDashboardResult {
  const [dashboard, setDashboard] = useState<CenterSevakDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (options?: { silent?: boolean }): Promise<void> => {
    const silent = options?.silent === true;
    if (!silent) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const data = await getCenterSevakDashboard();
      setDashboard(data);
    } catch (err: unknown) {
      logFetchError('Failed to load center sevak dashboard', err);
      setError(dashboardFetchError(err));
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  const silentRefresh = useCallback(() => {
    void fetchDashboard({ silent: true });
  }, [fetchDashboard]);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
    }, [fetchDashboard]),
  );
  useEffect(() => subscribeMatchDataInvalidation(silentRefresh), [silentRefresh]);
  useHomeLiveRefresh(dashboard?.liveMatches.map((m) => m.matchId) ?? [], silentRefresh);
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
