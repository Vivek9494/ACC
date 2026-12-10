import type {
  CaptainFeaturedMatchSummary,
  CaptainPendingManOfMatch,
  CaptainUpcomingMatchCardView,
} from './captain';
import type { DashboardPlayerPerformance } from './club-manager';
import type { ScorerStartableMatch } from './player';
import type { ParticipationPollCardView } from './poll';
import type { PendingScorecardConfirmationCardView } from './scorecard';
import type { TournamentSummary } from './tournament';

/** Per-tournament actions for the current user (computed server-side). */
export interface TournamentDashboardPermissions {
  canEdit: boolean;
  canDelete: boolean;
  canManageCenterPlayers: boolean;
}

/** One tournament row on a role dashboard, with permitted menu actions. */
export interface TournamentDashboardEntry {
  tournament: TournamentSummary;
  permissions: TournamentDashboardPermissions;
}

/** Center Sevak dashboard payload (GET /center-sevak/dashboard). */
export interface CenterSevakDashboard {
  liveMatches: CaptainFeaturedMatchSummary[];
  upcomingMatches: CaptainFeaturedMatchSummary[];
  /** Captain-only upcoming leather match card when this sevak is also Captain/VC. */
  upcomingMatchCard: CaptainUpcomingMatchCardView | null;
  /** Leather-ball participation poll; null when folded into {@link upcomingMatchCard}. */
  participationPoll: ParticipationPollCardView | null;
  /** Active per-match scorer grant — same Start/Continue card as Player/Captain home. */
  scorerMatch: ScorerStartableMatch | null;
  /** Winning-captain MoM pick when this sevak is also Captain/VC of that team. */
  pendingManOfMatch: CaptainPendingManOfMatch | null;
  /** Own-team scorecard confirmations when this sevak is also Captain/VC. */
  pendingScorecardConfirmations: PendingScorecardConfirmationCardView[];
  /** Center Sevaks are always players — zeros when no match data yet. */
  playerStats: DashboardPlayerPerformance;
  tournaments: TournamentDashboardEntry[];
}
