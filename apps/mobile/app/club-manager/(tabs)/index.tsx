import {
  type ClubManagerDashboard,
  type CaptainScorerAssignmentMatch,
  type ScorerStartableMatch,
} from '@acc/types';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { buildCaptainFeaturedMatchSections } from '../../../src/components/dashboard/buildDashboardFeaturedMatchSections';
import { buildPendingDutySections } from '../../../src/components/dashboard/buildPendingDutySections';
import { buildTeamLeadPollSections } from '../../../src/components/dashboard/buildTeamLeadPollSections';
import { DashboardScaffold } from '../../../src/components/dashboard/DashboardScaffold';
import { MatchSetupDialog } from '../../../src/components/dashboard/MatchSetupDialog';
import { YourPerformanceSection } from '../../../src/components/dashboard/YourPerformanceSection';
import { AssignScorerDialog } from '../../../src/components/scoring/AssignScorerDialog';
import { Text } from '../../../src/components/ui/Text';
import { TournamentDashboardCard } from '../../../src/components/ui/TournamentDashboardCard';
import { getClubManagerDashboard } from '../../../src/lib/api';
import { prependBroadcastSection } from '../../../src/lib/dashboard-broadcast';
import { dashboardFetchError, logFetchError } from '../../../src/lib/fetch-error';
import { useActiveBroadcast } from '../../../src/hooks/useActiveBroadcast';

export default function ClubManagerDashboardScreen(): React.ReactElement {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<ClubManagerDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignmentMatch, setAssignmentMatch] = useState<CaptainScorerAssignmentMatch | null>(null);
  const [setupMatch, setSetupMatch] = useState<ScorerStartableMatch | null>(null);
  const { broadcast } = useActiveBroadcast(!loading && !error);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getClubManagerDashboard()
      .then((data) => {
        if (!cancelled) setDashboard(data);
      })
      .catch((err: unknown) => {
        logFetchError('Failed to load club manager dashboard', err);
        if (!cancelled) {
          setError(dashboardFetchError(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return load();
  }, [load]);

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
        load,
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
              onPress={() => router.push(`/club-manager/tournament/${tournament.id}`)}
            />
          ))}
        </View>
      ) : null,
    ].filter((section) => section !== null);
  }, [dashboard, load, router]);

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
        onRetry={load}
        sections={sectionsWithBroadcast}
      />
      <AssignScorerDialog
        visible={assignmentMatch !== null}
        matchId={assignmentMatch?.matchId ?? null}
        assignedScorerUserId={assignmentMatch?.assignedScorer?.userId ?? null}
        onClose={() => setAssignmentMatch(null)}
        onAssigned={load}
      />
      <MatchSetupDialog
        visible={setupMatch !== null}
        match={setupMatch}
        onClose={() => setSetupMatch(null)}
      />
    </>
  );
}
