import type { GuestDashboard } from '@acc/types';
import { useCallback, useEffect, useState } from 'react';

import { getGuestDashboard } from '@acc/api-client';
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

  const load = useCallback(
    (silent = false) => {
      if (!provinceReady) {
        return () => undefined;
      }
      let cancelled = false;
      if (silent) {
        setRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      getGuestDashboard(provinceId)
        .then((data) => {
          if (!cancelled) setDashboard(data);
        })
        .catch((err: unknown) => {
          logFetchError('Failed to load guest dashboard', err);
          if (!cancelled) {
            setError(dashboardFetchError(err));
          }
        })
        .finally(() => {
          if (!cancelled) {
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
    return load(false);
  }, [load]);

  return {
    dashboard,
    isLoading: isLoading || !provinceReady || provinceStatus === 'detecting',
    refreshing,
    error,
    retry: () => {
      load(false);
    },
    refresh: () => {
      load(true);
    },
  };
}
