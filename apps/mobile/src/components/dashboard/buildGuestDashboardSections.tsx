import type { CaptainFeaturedMatchSummary, GuestDashboard } from '@acc/types';
import type { Router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  captainFeaturedToEntry,
  guestFeaturedHref,
} from '../../lib/dashboard-featured-match';
import { EmptyState } from '../ui/EmptyState';
import { MatchSummaryCard } from '../ui/MatchSummaryCard';
import { Text } from '../ui/Text';
import { TournamentDashboardCard } from '../ui/TournamentDashboardCard';
import { buildGuestLiveUpcomingMatchSections } from './buildDashboardFeaturedMatchSections';

function guestRecentSection(
  match: CaptainFeaturedMatchSummary,
  router: Router,
): ReactNode {
  const entry = captainFeaturedToEntry(match);
  return (
    <View key="recent-match" className="gap-3">
      <Text variant="section" className="font-sans-bold text-on-surface">Recent</Text>
      <MatchSummaryCard
        {...entry.card}
        onPress={() => router.push(guestFeaturedHref(match))}
      />
    </View>
  );
}

function guestTournamentSection(
  dashboard: GuestDashboard,
  router: Router,
): ReactNode | null {
  const tournament = dashboard.featuredTournament;
  if (!tournament) {
    return null;
  }
  return (
    <View key="featured-tournament" className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="section" className="font-sans-bold text-on-surface">
          Tournament
        </Text>
        <Pressable
          onPress={() => router.push('/guest/tournaments')}
          accessibilityRole="button"
          accessibilityLabel="See all tournaments"
          hitSlop={8}
        >
          <Text
            className="font-sans text-[15px] text-[#A3A4AA]"
            style={{ fontFamily: 'Montserrat_400Regular', fontSize: 15 }}
          >
            See all
          </Text>
        </Pressable>
      </View>
      <TournamentDashboardCard
        tournament={tournament}
        onPress={() => router.push(`/tournaments/${tournament.id}`)}
      />
    </View>
  );
}

export function buildGuestDashboardSections(
  dashboard: GuestDashboard,
  router: Router,
): ReactNode[] {
  const sections: ReactNode[] = [
    ...buildGuestLiveUpcomingMatchSections(
      dashboard.liveMatches,
      dashboard.upcomingMatches,
      router,
    ),
  ];

  if (dashboard.recentMatch) {
    sections.push(guestRecentSection(dashboard.recentMatch, router));
  }

  const tournamentSection = guestTournamentSection(dashboard, router);
  if (tournamentSection) {
    sections.push(tournamentSection);
  }

  if (sections.length === 0) {
    return [
      <EmptyState
        key="empty"
        title="No live matches right now"
        message="Browse public tournaments for fixtures, scorecards, and results."
        actionLabel="Browse tournaments"
        onAction={() => router.push('/guest/tournaments')}
      />,
    ];
  }

  return sections;
}
