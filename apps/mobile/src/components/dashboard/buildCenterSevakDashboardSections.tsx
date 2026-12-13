import {
  type CenterSevakDashboard,
  type AuthUser,
  type CaptainScorerAssignmentMatch,
  type ScorerStartableMatch,
} from '@acc/types';
import type { Router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { buildCaptainFeaturedMatchSections } from './buildDashboardFeaturedMatchSections';
import { buildPendingDutySections } from './buildPendingDutySections';
import { buildTeamLeadPollSections } from './buildTeamLeadPollSections';
import { YourPerformanceSection } from './YourPerformanceSection';
import { Text } from '../ui/Text';
import { TournamentDashboardCard } from '../ui/TournamentDashboardCard';
import { tournamentDetailHref } from '../../lib/tournament-detail-route';

export function buildCenterSevakDashboardSections(
  dashboard: CenterSevakDashboard,
  router: Router,
  user: AuthUser,
  _onTournamentDeleted?: () => void,
  onParticipationPollUpdated?: () => void,
  onOpenScorerAssignment?: (match: CaptainScorerAssignmentMatch) => void,
  onOpenMatchSetup?: (match: ScorerStartableMatch) => void,
): ReactNode[] {
  return [
    ...buildPendingDutySections(dashboard, router, onOpenMatchSetup),
    ...buildTeamLeadPollSections(
      dashboard.upcomingMatchCard,
      dashboard.participationPoll,
      onOpenScorerAssignment,
      onParticipationPollUpdated,
    ),
    ...buildCaptainFeaturedMatchSections(
      dashboard.liveMatches,
      dashboard.upcomingMatches,
      router,
    ),
    <YourPerformanceSection key="performance" performance={dashboard.playerStats} />,
    dashboard.tournaments.length > 0 ? (
      <View key="tournaments" className="gap-3">
        <Text variant="section" className="font-sans-bold text-on-surface">Tournaments</Text>
        {dashboard.tournaments.map(({ tournament }) => (
          <TournamentDashboardCard
            key={tournament.id}
            tournament={tournament}
            onPress={() => router.push(tournamentDetailHref(user, tournament.id))}
          />
        ))}
      </View>
    ) : null,
  ].filter((section) => section !== null);
}
