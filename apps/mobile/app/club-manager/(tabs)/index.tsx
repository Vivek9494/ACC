import {
  type ClubManagerDashboard,
  type CaptainScorerAssignmentMatch,
  type ScorerStartableMatch,
} from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { buildCaptainFeaturedMatchSections } from '../../../src/components/dashboard/buildDashboardFeaturedMatchSections';
import { buildPendingDutySections } from '../../../src/components/dashboard/buildPendingDutySections';
import { buildTeamLeadPollSections } from '../../../src/components/dashboard/buildTeamLeadPollSections';
import { DashboardScaffold } from '../../../src/components/dashboard/DashboardScaffold';
import { MatchSetupDialog } from '../../../src/components/dashboard/MatchSetupDialog';
import { YourPerformanceSection } from '../../../src/components/dashboard/YourPerformanceSection';
import { AssignScorerDialog } from '../../../src/components/scoring/AssignScorerDialog';
import { Text } from '@acc/ui';
import { TournamentDashboardCard } from '../../../src/components/ui/TournamentDashboardCard';
import { getClubManagerDashboard } from '@acc/api-client';
import { prependBroadcastSection } from '../../../src/lib/dashboard-broadcast';
import {
  subscribeHomeDashboardRefresh,
  subscribePendingManOfMatchCleared,
} from '../../../src/lib/dashboard-refresh';
import { dashboardFetchError, logFetchError } from '../../../src/lib/fetch-error';
import { subscribeMatchDataInvalidation } from '../../../src/lib/match-data-invalidation';
import { useActiveBroadcast } from '../../../src/hooks/useActiveBroadcast';
import { useHomeLiveRefresh } from '../../../src/hooks/useHomeLiveRefresh';
import { useAuth } from '../../../src/lib/auth-context';
import { useTournamentDetailPress } from '../../../src/lib/use-safe-navigate';

export default function ClubManagerDashboardScreen(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const onTournamentPress = useTournamentDetailPress(user);
  const [dashboard, setDashboard] = useState<ClubManagerDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignmentMatch, setAssignmentMatch] = useState<CaptainScorerAssignmentMatch | null>(null);
  const [setupMatch, setSetupMatch] = useState<ScorerStartableMatch | null>(null);
  const { broadcast } = useActiveBroadcast(!loading && !error);

  const fetchDashboard = useCallback(async (options?: { silent?: boolean }): Promise<void> => {
    const silent = options?.silent === true;
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      setDashboard(await getClubManagerDashboard());
    } catch (err: unknown) {
      logFetchError('Failed to load club manager dashboard', err);
      setError(dashboardFetchError(err));
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
    }, [fetchDashboard]),
  );
  useEffect(
    () => subscribeMatchDataInvalidation(() => void fetchDashboard({ silent: true })),
    [fetchDashboard],
  );
  useEffect(
    () => subscribeHomeDashboardRefresh(() => fetchDashboard({ silent: true })),
    [fetchDashboard],
  );
  useHomeLiveRefresh(
    dashboard?.liveMatches.map((m) => m.matchId) ?? [],
    () => void fetchDashboard({ silent: true }),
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

  const sections = useMemo(() => {
    if (!dashboard) {
      return [];
    }

    return [
      ...buildPendingDutySections(dashboard, router, (match) => setSetupMatch(match)),
      ...buildTeamLeadPollSections(
        dashboard.upcomingMatchCard,
        dashboard.participationPoll,
        (match) => setAssignmentMatch(match),
        () => void fetchDashboard(),
      ),
      ...buildCaptainFeaturedMatchSections(
        dashboard.liveMatches,
        dashboard.upcomingMatches,
        router,
      ),
      dashboard.playerStats != null ? (
        <YourPerformanceSection key="performance" performance={dashboard.playerStats} />
      ) : null,
      dashboard.tournaments.length > 0 ? (
        <View key="tournaments" className="gap-3">
          <Text variant="section" className="font-sans-bold text-on-surface">Tournaments</Text>
          {dashboard.tournaments.map(({ tournament }) => (
            <TournamentDashboardCard
              key={tournament.id}
              tournament={tournament}
              onPress={() => onTournamentPress(tournament.id)}
            />
          ))}
        </View>
      ) : null,
    ].filter((section) => section !== null);
  }, [dashboard, fetchDashboard, onTournamentPress, router]);

  const sectionsWithBroadcast = useMemo(
    () => prependBroadcastSection(sections, broadcast),
    [broadcast, sections],
  );

  return (
    <>
      <DashboardScaffold
        headerFallbackName="Manager"
        isLoading={loading}
        error={error}
        onRetry={() => void fetchDashboard()}
        sections={sectionsWithBroadcast}
      />
      <AssignScorerDialog
        visible={assignmentMatch !== null}
        matchId={assignmentMatch?.matchId ?? null}
        assignedScorerUserId={assignmentMatch?.assignedScorer?.userId ?? null}
        onClose={() => setAssignmentMatch(null)}
        onAssigned={() => void fetchDashboard()}
      />
      <MatchSetupDialog
        visible={setupMatch !== null}
        match={setupMatch}
        onClose={() => setSetupMatch(null)}
      />
    </>
  );
}
