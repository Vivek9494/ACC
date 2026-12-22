import type { AdminOverview, ScorerStartableMatch } from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { AdminPasswordResetOtpAnalyticsCard } from '../../../src/components/admin/AdminPasswordResetOtpAnalyticsCard';
import { AdminUsersByGeographyAccordion } from '../../../src/components/admin/AdminUsersByGeographyAccordion';
import { buildCaptainFeaturedMatchSections } from '../../../src/components/dashboard/buildDashboardFeaturedMatchSections';
import { buildPendingDutySections } from '../../../src/components/dashboard/buildPendingDutySections';
import { DashboardScaffold } from '../../../src/components/dashboard/DashboardScaffold';
import { MatchSetupDialog } from '../../../src/components/dashboard/MatchSetupDialog';
import { Card, Text } from '@acc/ui';
import { getAdminOverview } from '@acc/api-client';
import { prependBroadcastSection } from '../../../src/lib/dashboard-broadcast';
import {
  subscribeHomeDashboardRefresh,
  subscribePendingManOfMatchCleared,
} from '../../../src/lib/dashboard-refresh';
import { dashboardFetchError, logFetchError } from '../../../src/lib/fetch-error';
import { subscribeMatchDataInvalidation } from '../../../src/lib/match-data-invalidation';
import { useActiveBroadcast } from '../../../src/hooks/useActiveBroadcast';
import { useHomeLiveRefresh } from '../../../src/hooks/useHomeLiveRefresh';

/** Two caption lines (12/16) so 1- and 2-line labels share the same number baseline. */
const OVERVIEW_LABEL_MIN_HEIGHT = 32;

function OverviewMetric({ label, value }: { label: string; value: number }): React.ReactElement {
  return (
    <View className="min-w-0 flex-1 gap-1">
      <Text
        numberOfLines={2}
        className="font-sans-medium text-caption uppercase tracking-wider text-on-surface-variant"
        style={{ minHeight: OVERVIEW_LABEL_MIN_HEIGHT }}
      >
        {label}
      </Text>
      <Text className="font-sans-bold text-2xl text-on-surface">{value}</Text>
    </View>
  );
}

export default function AdminDashboardScreen(): React.ReactElement {
  const router = useRouter();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [setupMatch, setSetupMatch] = useState<ScorerStartableMatch | null>(null);
  const { broadcast } = useActiveBroadcast(!loading && !error);

  const fetchOverview = useCallback(async (options?: { silent?: boolean }): Promise<void> => {
    const silent = options?.silent === true;
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      setOverview(await getAdminOverview());
    } catch (err: unknown) {
      logFetchError('Failed to load admin dashboard', err);
      setError(dashboardFetchError(err));
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchOverview();
    }, [fetchOverview]),
  );
  useEffect(
    () => subscribeMatchDataInvalidation(() => void fetchOverview({ silent: true })),
    [fetchOverview],
  );
  useEffect(
    () => subscribeHomeDashboardRefresh(() => fetchOverview({ silent: true })),
    [fetchOverview],
  );
  useHomeLiveRefresh(
    overview?.liveMatches.map((m) => m.matchId) ?? [],
    () => void fetchOverview({ silent: true }),
  );
  useEffect(
    () =>
      subscribePendingManOfMatchCleared((matchId) => {
        setOverview((prev) => {
          if (!prev || prev.pendingManOfMatch?.matchId !== matchId) {
            return prev;
          }
          return { ...prev, pendingManOfMatch: null };
        });
      }),
    [],
  );

  const sections = useMemo(() => {
    if (!overview) {
      return [];
    }

    return [
      ...buildPendingDutySections(overview, router, (match) => setSetupMatch(match)),
      ...buildCaptainFeaturedMatchSections(overview.liveMatches, overview.upcomingMatches, router),
      <Card accent key="system-overview">
        <Text className="mb-4 font-sans-bold text-lg text-on-surface">System Overview</Text>
        <View className="gap-4">
          <View className="flex-row gap-4">
            <OverviewMetric label="Provinces" value={overview.provinceCount} />
            <OverviewMetric label="Centers" value={overview.centerCount} />
          </View>
          <View className="flex-row gap-4">
            <OverviewMetric
              label="Completed Tournaments"
              value={overview.completedTournamentCount}
            />
            <OverviewMetric label="Total Users" value={overview.totalUserCount} />
          </View>
        </View>
      </Card>,
      <AdminPasswordResetOtpAnalyticsCard key="password-reset-otp-analytics" />,
      <AdminUsersByGeographyAccordion key="users-by-geography" />,
    ].filter((section) => section !== null);
  }, [overview, router]);

  const sectionsWithBroadcast = useMemo(
    () => prependBroadcastSection(sections, broadcast),
    [broadcast, sections],
  );

  return (
    <>
      <DashboardScaffold
        headerFallbackName="Admin"
        isLoading={loading}
        error={error}
        onRetry={() => void fetchOverview()}
        sections={sectionsWithBroadcast}
      />
      <MatchSetupDialog
        visible={setupMatch !== null}
        match={setupMatch}
        onClose={() => setSetupMatch(null)}
      />
    </>
  );
}
