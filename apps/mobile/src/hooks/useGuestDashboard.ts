import type { GuestDashboard } from '@acc/types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getGuestDashboard } from '@acc/api-client';
import { useHomeLiveRefresh } from './useHomeLiveRefresh';
import { dashboardFetchError, logFetchError } from '../lib/fetch-error';
import { useGuestProvince } from '../lib/guest-province-context';

export interface UseGuestDashboardResult {
  dashboard: GuestDashboard | null;
  isLoading: boolean;
  refreshing: boolean;
  error: string | null;
  retry: () => void;
  refresh: () => void;
}

/** Fetches GET /guest/dashboard — optional guest provinceId display filter. */
export function useGuestDashboard(): UseGuestDashboardResult {
  const { preference, status: provinceStatus } = useGuestProvince();
  const provinceId = preference?.provinceId ?? null;
  const provinceReady = provinceStatus !== 'loading-preference' && preference !== undefined;

  const [dashboard, setDashboard] = useState<GuestDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** `quiet` = background live refresh: no spinner, keeps last good data on error. */
  const load = useCallback(
    (mode: 'initial' | 'pull' | 'quiet' = 'initial') => {
      if (!provinceReady) {
        return () => undefined;
      }
      let cancelled = false;
      if (mode === 'pull') {
        setRefreshing(true);
      } else if (mode === 'initial') {
        setIsLoading(true);
      }
      if (mode !== 'quiet') {
        setError(null);
      }
      getGuestDashboard(provinceId)
        .then((data) => {
          if (!cancelled) setDashboard(data);
        })
        .catch((err: unknown) => {
          logFetchError('Failed to load guest dashboard', err);
          if (!cancelled && mode !== 'quiet') {
            setError(dashboardFetchError(err));
          }
        })
        .finally(() => {
          if (!cancelled && mode !== 'quiet') {
            setIsLoading(false);
            setRefreshing(false);
          }
        });
      return () => {
        cancelled = true;
      };
    },
    [provinceId, provinceReady],
  );

  useEffect(() => {
    return load('initial');
  }, [load]);

  const quietRefresh = useCallback(() => {
    load('quiet');
  }, [load]);
  const hasFocused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (hasFocused.current) {
        quietRefresh();
      }
      hasFocused.current = true;
    }, [quietRefresh]),
  );
  useHomeLiveRefresh(dashboard?.liveMatches.map((m) => m.matchId) ?? [], quietRefresh);

  return {
    dashboard,
    isLoading: isLoading || !provinceReady || provinceStatus === 'detecting',
    refreshing,
    error,
    retry: () => {
      load('initial');
    },
    refresh: () => {
      load('pull');
    },
  };
}
