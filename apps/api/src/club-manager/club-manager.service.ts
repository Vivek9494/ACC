import {
  type AuthUser,
  type ClubManagerDashboard,
  type DashboardPlayerPerformance,
} from '@acc/types';
import { Injectable } from '@nestjs/common';

import { CaptainService } from '../captain/captain.service';
import { DashboardFeaturedMatchesService } from '../matches/dashboard-featured-matches.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlayerStatsService } from '../player-stats/player-stats.service';
import { TournamentsService } from '../tournaments/tournaments.service';

@Injectable()
export class ClubManagerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly playerStatsService: PlayerStatsService,
    private readonly tournaments: TournamentsService,
    private readonly dashboardFeaturedMatches: DashboardFeaturedMatchesService,
    private readonly captain: CaptainService,
  ) {}

  async getDashboard(actor: AuthUser): Promise<ClubManagerDashboard> {
    const [
      tournaments,
      liveMatchesRaw,
      upcomingMatchesRaw,
      playerStats,
      teamLeadMatchCards,
      squadParticipationPoll,
      duties,
    ] = await Promise.all([
      this.tournaments.listDashboardEntries(actor),
      this.dashboardFeaturedMatches.loadLiveMatches(actor),
      this.dashboardFeaturedMatches.loadUpcomingMatches(actor),
      this.loadPlayerStats(actor.id),
      this.captain.loadTeamLeadMatchCards(actor),
      this.captain.loadSquadParticipationPoll(actor.id),
      this.captain.loadPendingCaptainDuties(actor),
    ]);

    const scorerMatch = duties.scorerMatch;
    const excludeScorer = <T extends { matchId: string }>(matches: T[]) =>
      scorerMatch ? matches.filter((match) => match.matchId !== scorerMatch.matchId) : matches;

    return {
      liveMatches: excludeScorer(liveMatchesRaw),
      upcomingMatches: excludeScorer(upcomingMatchesRaw),
      upcomingMatchCard: teamLeadMatchCards.upcomingMatchCard,
      participationPoll: teamLeadMatchCards.upcomingMatchCard ? null : squadParticipationPoll,
      scorerMatch,
      pendingManOfMatch: duties.pendingManOfMatch,
      pendingScorecardConfirmations: duties.pendingScorecardConfirmations,
      playerStats,
      tournaments,
    };
  }

  private async loadPlayerStats(managerId: string): Promise<DashboardPlayerPerformance | null> {
    const registration = await this.prisma.registration.findFirst({
      where: { userId: managerId },
      select: { id: true },
    });
    if (!registration) {
      return null;
    }

    return this.playerStatsService.buildDashboardHighLevelStats(managerId);
  }
}
