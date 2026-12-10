import { type AuthUser, type CenterSevakDashboard } from '@acc/types';
import { Injectable } from '@nestjs/common';

import { CaptainService } from '../captain/captain.service';
import { DashboardFeaturedMatchesService } from '../matches/dashboard-featured-matches.service';
import { ParticipationPollService } from '../participation-poll/participation-poll.service';
import { PlayerStatsService } from '../player-stats/player-stats.service';
import { TournamentsService } from '../tournaments/tournaments.service';

@Injectable()
export class CenterSevakService {
  constructor(
    private readonly tournaments: TournamentsService,
    private readonly playerStatsService: PlayerStatsService,
    private readonly dashboardFeaturedMatches: DashboardFeaturedMatchesService,
    private readonly participationPolls: ParticipationPollService,
    private readonly captain: CaptainService,
  ) {}

  async getDashboard(userId: string, actor: AuthUser): Promise<CenterSevakDashboard> {
    // Heal missing Sevak RoleAssignment when possible; never block Home.
    await this.tournaments.resolveCenterSevakCenterIds(userId);

    const [
      liveMatchesRaw,
      upcomingMatchesRaw,
      participationPoll,
      playerStats,
      tournaments,
      teamLeadMatchCards,
      duties,
    ] = await Promise.all([
      this.dashboardFeaturedMatches.loadLiveMatches(actor),
      this.dashboardFeaturedMatches.loadUpcomingMatches(actor),
      this.participationPolls.loadDashboardPoll(userId),
      this.playerStatsService.buildDashboardHighLevelStats(userId),
      this.tournaments.listDashboardEntries(actor),
      this.captain.loadTeamLeadMatchCards(actor),
      this.captain.loadPendingCaptainDuties(actor),
    ]);

    const scorerMatch = duties.scorerMatch;
    const excludeScorer = <T extends { matchId: string }>(matches: T[]) =>
      scorerMatch ? matches.filter((match) => match.matchId !== scorerMatch.matchId) : matches;

    return {
      liveMatches: excludeScorer(liveMatchesRaw),
      upcomingMatches: excludeScorer(upcomingMatchesRaw),
      upcomingMatchCard: teamLeadMatchCards.upcomingMatchCard,
      participationPoll: teamLeadMatchCards.upcomingMatchCard ? null : participationPoll,
      scorerMatch,
      pendingManOfMatch: duties.pendingManOfMatch,
      pendingScorecardConfirmations: duties.pendingScorecardConfirmations,
      playerStats,
      tournaments,
    };
  }
}
