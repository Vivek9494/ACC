import {
  BALLS_PER_OVER,
  BEST_ECONOMY_MIN_LEGAL_BALLS,
  BEST_STRIKE_RATE_MIN_BALLS,
  bestEconomies,
  bestStrikeRates,
  formatLeaderboardEconomy,
  formatLeaderboardStrikeRate,
  topRunScorers,
  topWicketTakers,
  shouldShowGroupsTab,
  type DismissalNameResolver,
  type InningsScorecard,
  type MatchListItem,
  type ScorecardResponse,
  type TeamSummary,
  type TournamentDetail,
  type TournamentLeaderboard,
  type TournamentStatsView,
} from '@acc/types';

export const DETAIL_TABS = [
  { path: 'teams', label: 'Teams' },
  { path: 'groups', label: 'Groups' },
  { path: 'matches', label: 'Matches' },
  { path: 'points', label: 'Points table' },
  { path: 'stats', label: 'Tournament stats' },
  { path: 'registrations', label: 'Registrations' },
  { path: 'details', label: 'Details' },
] as const;

export type DetailTabPath = (typeof DETAIL_TABS)[number]['path'];

/** `/tournaments/:id/groups?newGroup=1` opens the Add New Group modal (Matches → Setup Required). */
export const NEW_GROUP_PARAM = 'newGroup';

type GroupsTabInput = Pick<TournamentDetail, 'type' | 'ballType' | 'matchSchedulingFormat' | 'groupCount'>;

/** Tabs for this tournament — Groups only for Group Stage + Knockout or unfinalized tennis. */
export function visibleDetailTabs(tournament: GroupsTabInput | undefined): (typeof DETAIL_TABS)[number][] {
  return DETAIL_TABS.filter(
    (tab) => tab.path !== 'groups' || (tournament !== undefined && shouldShowGroupsTab(tournament)),
  );
}

/** Teams not in any group — the pool for Add New Group and a group's Edit. */
export function unassignedTeams<T extends Pick<TeamSummary, 'groupId'>>(teams: readonly T[]): T[] {
  return teams.filter((team) => team.groupId == null);
}

/** Add New Group is disabled once every team already belongs to a group. */
export function allTeamsAssigned(teams: readonly Pick<TeamSummary, 'groupId'>[]): boolean {
  return teams.length > 0 && unassignedTeams(teams).length === 0;
}

/** Add / remove diff between a group's saved teams and the dialog selection. */
export function groupMemberDiff(
  currentTeamIds: readonly string[],
  selectedTeamIds: readonly string[],
): { addTeamIds: string[]; removeTeamIds: string[] } {
  const current = new Set(currentTeamIds);
  const selected = new Set(selectedTeamIds);
  return {
    addTeamIds: [...selected].filter((id) => !current.has(id)),
    removeTeamIds: [...current].filter((id) => !selected.has(id)),
  };
}

/** Four-up card grid shared by the Teams, Matches and Tournament stats tabs (sized to the tab container). */
export const DETAIL_GRID = 'grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-4';

// matchDate is a calendar day (YYYY-MM-DD) — format in UTC so it never shifts a day.
const MATCH_DAY = new Intl.DateTimeFormat('en-CA', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const MATCH_TIME = new Intl.DateTimeFormat('en-CA', { hour: 'numeric', minute: '2-digit' });

/** "Sat, Jul 11, 2026 · 9:30 a.m." — date only when no start time; "Date TBD" when neither. */
export function formatMatchWhen(match: Pick<MatchListItem, 'matchDate' | 'startTime'>): string {
  const day = match.matchDate ? new Date(`${match.matchDate}T00:00:00.000Z`) : null;
  const start = match.startTime ? new Date(match.startTime) : null;
  const dayText = day && !Number.isNaN(day.getTime()) ? MATCH_DAY.format(day) : null;
  const timeText = start && !Number.isNaN(start.getTime()) ? MATCH_TIME.format(start) : null;
  if (dayText && timeText) return `${dayText} · ${timeText}`;
  return dayText ?? (start && timeText ? `${MATCH_DAY.format(start)} · ${timeText}` : 'Date TBD');
}

/** "47/1 (3.0)" → { score: "47/1", overs: "3.0" }; non-score lines (e.g. "Yet to Bat") keep overs null. */
export function splitScoreLine(scoreLine: string): { score: string; overs: string | null } {
  const match = /^(.*?)\s*\(([^)]+)\)$/.exec(scoreLine.trim());
  return match?.[1] && match[2] ? { score: match[1], overs: match[2] } : { score: scoreLine, overs: null };
}

/** Active (non-deleted) fixtures in schedule order. */
export function visibleMatches(matches: readonly MatchListItem[]): MatchListItem[] {
  return matches.filter((match) => !match.isDeleted);
}

/** Player id → display name from the scorecard's bundled display context. */
export function scorecardNameResolver(card: Pick<ScorecardResponse, 'display'>): DismissalNameResolver {
  return (id) => (id ? card.display.players[id] : undefined) ?? 'Unknown player';
}

/** Batting / bowling side names for an innings (display labels, else the match list teams). */
export function inningsTeams(
  card: Pick<ScorecardResponse, 'display'>,
  innings: Pick<InningsScorecard, 'inningsId' | 'battingTeamId' | 'bowlingTeamId'>,
  match?: Pick<MatchListItem, 'teamA' | 'teamB'> | null,
): { batting: string; bowling: string; battingLogoUrl: string | null } {
  const label = card.display.innings.find((row) => row.inningsId === innings.inningsId);
  const teamName = (teamId: string | null): string | null => {
    if (!match || !teamId) return null;
    if (match.teamA.id === teamId) return match.teamA.name;
    if (match.teamB.id === teamId) return match.teamB.name;
    return null;
  };
  return {
    batting: label?.battingTeamName ?? teamName(innings.battingTeamId) ?? 'Batting side',
    bowling: label?.bowlingTeamName ?? teamName(innings.bowlingTeamId) ?? 'Bowling side',
    battingLogoUrl: label?.battingTeamLogoUrl ?? null,
  };
}

/** Innings in play order; super overs are labelled after the main innings. */
export function orderedInnings(card: Pick<ScorecardResponse, 'innings'>): InningsScorecard[] {
  return [...card.innings].sort((left, right) => left.sequence - right.sequence);
}

/** One grid cell on the match scorecard — a started innings, or a yet-to-bat placeholder. */
export type ScorecardInningsSlot =
  | { kind: 'innings'; innings: InningsScorecard }
  | {
      kind: 'pending';
      sequence: number;
      battingTeamName: string;
      battingLogoUrl: string | null;
    };

/**
 * Scorecard grid slots: started innings in order, plus a second-innings
 * "Yet to bat" placeholder while only the first innings exists.
 */
export function scorecardInningsSlots(
  card: ScorecardResponse,
  match?: Pick<MatchListItem, 'teamA' | 'teamB'> | null,
): ScorecardInningsSlot[] {
  const started = orderedInnings(card);
  const slots: ScorecardInningsSlot[] = started.map((innings) => ({ kind: 'innings', innings }));
  if (started.length !== 1) return slots;

  const first = started[0]!;
  const sides = inningsTeams(card, first, match);
  const bowlingId = first.bowlingTeamId;
  let battingLogoUrl: string | null = null;
  if (match && bowlingId) {
    if (match.teamA.id === bowlingId) battingLogoUrl = match.teamA.logoUrl;
    else if (match.teamB.id === bowlingId) battingLogoUrl = match.teamB.logoUrl;
  }
  slots.push({
    kind: 'pending',
    sequence: first.sequence + 1,
    battingTeamName: sides.bowling,
    battingLogoUrl,
  });
  return slots;
}

/** "1-12 (A. Patel, 2.3 ov), 2-40 (…)" — compact fall-of-wickets line under the batting table. */
export function formatFallOfWicketsLine(
  innings: Pick<InningsScorecard, 'fallOfWickets'>,
  nameOf: DismissalNameResolver,
): string {
  return innings.fallOfWickets
    .map((fow) => `${fow.wicketNumber}-${fow.teamRuns} (${nameOf(fow.playerId)}, ${fow.oversText} ov)`)
    .join(', ');
}

export interface LeaderCardRow {
  userId: string;
  firstName: string;
  lastName: string;
  profilePhotoUrl: string | null;
  teamName: string;
  value: string;
}

export type LeaderCardId = 'batting' | 'bowling' | 'strikeRate' | 'sixes' | 'fours' | 'economy';

export interface LeaderCard {
  id: LeaderCardId;
  title: string;
  metric: string;
  /** Uppercase unit under the spotlight value (RUNS, WKTS, …). */
  unit: string;
  emptyText: string;
  /** Qualification rule shown in the header (Best economy / strike rate). */
  note?: string;
  /** Lower value is better (Best Economy) — progress bars use leader ÷ value. */
  lowerIsBetter?: boolean;
  rows: LeaderCardRow[];
}

/** Parse a leaderboard display value for bars / tie ranks. */
export function parseLeaderValue(value: string): number {
  const n = Number.parseFloat(value.replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Competition ranks: equal values share a rank; the next distinct value jumps
 * (1, 2, 2, 4).
 */
export function competitionRanks(values: readonly number[]): number[] {
  const ranks: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i === 0 || values[i] !== values[i - 1]) {
      ranks.push(i + 1);
    } else {
      ranks.push(ranks[i - 1]!);
    }
  }
  return ranks;
}

/** Progress bar width 0–1 relative to the leader (handles Best Economy). */
export function leaderBarRatio(
  value: number,
  leaderValue: number,
  lowerIsBetter: boolean,
): number {
  if (leaderValue <= 0 || value <= 0) return 0;
  const ratio = lowerIsBetter ? leaderValue / value : value / leaderValue;
  return Math.min(1, Math.max(0, ratio));
}

/** The six Tournament Stats cards (top 10 each), built from the cached leaderboard + stats payloads. */
export function buildLeaderCards(
  leaderboard: Pick<TournamentLeaderboard, 'batting' | 'bowling'> | undefined,
  stats: Pick<TournamentStatsView, 'mostSixes' | 'mostFours'> | undefined,
): LeaderCard[] {
  const batting = leaderboard?.batting.entries ?? [];
  const bowling = leaderboard?.bowling.entries ?? [];
  return [
    {
      id: 'batting',
      title: 'Most Runs',
      metric: 'Runs',
      unit: 'RUNS',
      emptyText: 'No runs scored yet.',
      rows: topRunScorers(batting).map((e) => ({ ...e, value: String(e.runs) })),
    },
    {
      id: 'bowling',
      title: 'Most Wickets',
      metric: 'Wkts',
      unit: 'WKTS',
      emptyText: 'No wickets taken yet.',
      rows: topWicketTakers(bowling).map((e) => ({ ...e, value: String(e.wickets) })),
    },
    {
      id: 'strikeRate',
      title: 'Best Strike Rate',
      metric: 'SR',
      unit: 'SR',
      note: `Min ${BEST_STRIKE_RATE_MIN_BALLS} balls faced`,
      emptyText: `No batter has faced ${BEST_STRIKE_RATE_MIN_BALLS} balls yet.`,
      rows: bestStrikeRates(batting).map((e) => ({ ...e, value: formatLeaderboardStrikeRate(e.strikeRate) })),
    },
    {
      id: 'sixes',
      title: 'Most Sixes',
      metric: '6s',
      unit: '6S',
      emptyText: 'No sixes hit yet.',
      rows: (stats?.mostSixes ?? []).map((e) => ({ ...e, value: String(e.count) })),
    },
    {
      id: 'fours',
      title: 'Most Fours',
      metric: '4s',
      unit: '4S',
      emptyText: 'No fours hit yet.',
      rows: (stats?.mostFours ?? []).map((e) => ({ ...e, value: String(e.count) })),
    },
    {
      id: 'economy',
      title: 'Best Economy',
      metric: 'Econ',
      unit: 'ECON',
      note: `Min ${BEST_ECONOMY_MIN_LEGAL_BALLS / BALLS_PER_OVER} overs`,
      emptyText: `No bowler has bowled ${BEST_ECONOMY_MIN_LEGAL_BALLS / BALLS_PER_OVER} overs yet.`,
      lowerIsBetter: true,
      rows: bestEconomies(bowling).map((e) => ({ ...e, value: formatLeaderboardEconomy(e.economy) })),
    },
  ];
}
