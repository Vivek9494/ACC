/**
 * Tournament Matches tab list cards — display state, ordering, and API shape.
 */

import { canViewAdminUsersDirectory } from './admin';
import type { UserRole } from './auth';
import type { HomeAway } from './match';
import { MatchState, LIVE_MATCH_STATES, type MatchState as MatchStateType } from './match';
import { RegistrationStatus, type RegistrationStatus as RegistrationStatusType } from './registration';
import { InningsType, type InningsScorecard } from './scoring';
export const MatchCardDisplayState = {
  Completed: 'COMPLETED',
  Live: 'LIVE',
  Scheduled: 'SCHEDULED',
  Cancelled: 'CANCELLED',
} as const;
export type MatchCardDisplayState =
  (typeof MatchCardDisplayState)[keyof typeof MatchCardDisplayState];

/** Card chrome per display bucket — badge copy comes from {@link MATCH_STATE_BADGE_META}. */
export const MATCH_CARD_DISPLAY_META: Record<
  MatchCardDisplayState,
  { badgeLabel: string; contextStatusLine: string }
> = {
  [MatchCardDisplayState.Live]: { badgeLabel: 'LIVE', contextStatusLine: 'LIVE' },
  [MatchCardDisplayState.Scheduled]: {
    badgeLabel: 'Scheduled',
    contextStatusLine: 'SCHEDULED',
  },
  [MatchCardDisplayState.Completed]: {
    badgeLabel: 'Completed',
    contextStatusLine: 'COMPLETED',
  },
  [MatchCardDisplayState.Cancelled]: {
    badgeLabel: 'Cancelled',
    contextStatusLine: 'CANCELLED',
  },
};

/** Visual bucket for match-status badges on list cards. */
export const MatchStateBadgeStyle = {
  Live: 'live',
  Muted: 'muted',
  Completed: 'completed',
  Cancelled: 'cancelled',
  Paused: 'paused',
  Delayed: 'delayed',
  PreLive: 'preLive',
} as const;
export type MatchStateBadgeStyle =
  (typeof MatchStateBadgeStyle)[keyof typeof MatchStateBadgeStyle];

export interface MatchStateBadgeMeta {
  label: string;
  style: MatchStateBadgeStyle;
}

/** Single source of truth: machine state → badge label + style on match list cards. */
export const MATCH_STATE_BADGE_META: Record<MatchStateType, MatchStateBadgeMeta> = {
  [MatchState.Live]: { label: 'LIVE', style: MatchStateBadgeStyle.Live },
  [MatchState.Scheduled]: { label: 'Scheduled', style: MatchStateBadgeStyle.Muted },
  [MatchState.PlayingXiLocked]: {
    label: 'Playing 11 Locked',
    style: MatchStateBadgeStyle.PreLive,
  },
  [MatchState.TossCompleted]: { label: 'Toss Completed', style: MatchStateBadgeStyle.PreLive },
  [MatchState.Delayed]: { label: 'Delayed', style: MatchStateBadgeStyle.Delayed },
  [MatchState.RainInterrupted]: {
    label: 'Rain Interrupted',
    style: MatchStateBadgeStyle.Paused,
  },
  [MatchState.Cancelled]: { label: 'Cancelled', style: MatchStateBadgeStyle.Cancelled },
  [MatchState.NoResult]: { label: 'No Result', style: MatchStateBadgeStyle.Muted },
  [MatchState.Completed]: { label: 'Completed', style: MatchStateBadgeStyle.Completed },
  /** Legacy rows — display the same Completed badge (scoring ended). */
  [MatchState.ScorecardLocked]: { label: 'Completed', style: MatchStateBadgeStyle.Completed },
};

/** Badge display treats legacy locked rows as Completed (scoring ended). */
export function normalizeMatchStateForBadge(state: string): MatchStateType {
  if (state === MatchState.ScorecardLocked) {
    return MatchState.Completed;
  }
  return state as MatchStateType;
}

const FALLBACK_BADGE_META: MatchStateBadgeMeta = {
  label: 'Unknown',
  style: MatchStateBadgeStyle.Muted,
};

/** Resolve badge metadata for a match state, with a safe fallback for legacy/unexpected values. */
export function resolveMatchStateBadge(state: string): MatchStateBadgeMeta {
  const normalized = normalizeMatchStateForBadge(state);
  const known = MATCH_STATE_BADGE_META[normalized];
  if (known) {
    return known;
  }
  const humanized = state
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
  return { label: humanized || FALLBACK_BADGE_META.label, style: MatchStateBadgeStyle.Muted };
}

/** Shown under a team name during live 1st innings when that side has not batted yet. */
export const MATCH_LIST_YET_TO_BAT_LABEL = 'Yet to Bat';

export interface MatchListTeamView {
  id: string | null;
  name: string;
  logoUrl: string | null;
  /**
   * Per-team batting line under the name, e.g. `"12/0 (2.0)"` or
   * {@link MATCH_LIST_YET_TO_BAT_LABEL}. Null when scheduled / no innings yet.
   */
  scoreLine: string | null;
}

/** Populated from the scoring engine / live feed when a match is in progress. */
export interface MatchLiveScoreSummary {
  inningsNumber: number;
  runs: number;
  wickets: number;
  /** Decimal overs text, e.g. `"15.2"`. */
  oversText: string;
}

type MatchListScoreInnings = Pick<
  InningsScorecard,
  'inningsType' | 'battingTeamId' | 'runs' | 'wickets' | 'oversText' | 'closed'
>;

/** Formats a team's normal-innings total as `runs/wickets (overs)` for list cards. */
export function formatMatchListTeamScoreLine(
  innings: readonly Pick<InningsScorecard, 'runs' | 'wickets' | 'oversText' | 'closed'>[],
): string | null {
  if (innings.length === 0) {
    return null;
  }
  const primary = innings[innings.length - 1]!;
  const runs = innings.reduce((sum, inn) => sum + inn.runs, 0);
  const wickets = innings.reduce((sum, inn) => sum + inn.wickets, 0);
  const runsWickets = primary.closed && wickets >= 10 ? `${runs}` : `${runs}/${wickets}`;
  return `${runsWickets} (${primary.oversText})`;
}

function matchListInningsBelongToTeam(
  inn: Pick<InningsScorecard, 'battingTeamId'>,
  teamId: string | null,
  side: 'home' | 'away',
  awayIsExternal: boolean,
): boolean {
  if (teamId != null) {
    return inn.battingTeamId === teamId;
  }
  // External opponent owns null battingTeamId (ACC leather / name-only side).
  return side === 'away' && awayIsExternal && inn.battingTeamId == null;
}

/**
 * Maps normal-innings scores onto home/away by {@link InningsScorecard.battingTeamId}
 * (never by left/right). Super Overs are excluded — main-innings scores only.
 */
export function resolveMatchListTeamScoreLines(input: {
  innings: readonly MatchListScoreInnings[];
  teamAId: string | null;
  teamBId: string | null;
  /** True when Team B is an unregistered external opponent (`awayTeamId` null). */
  awayIsExternal: boolean;
  /**
   * When true (live / rain), a side with no normal innings while the other has
   * batted shows {@link MATCH_LIST_YET_TO_BAT_LABEL}.
   */
  showYetToBat: boolean;
}): { teamAScoreLine: string | null; teamBScoreLine: string | null } {
  const normals = input.innings.filter((inn) => inn.inningsType === InningsType.Normal);
  const teamAInnings = normals.filter((inn) =>
    matchListInningsBelongToTeam(inn, input.teamAId, 'home', input.awayIsExternal),
  );
  const teamBInnings = normals.filter((inn) =>
    matchListInningsBelongToTeam(inn, input.teamBId, 'away', input.awayIsExternal),
  );

  let teamAScoreLine = formatMatchListTeamScoreLine(teamAInnings);
  let teamBScoreLine = formatMatchListTeamScoreLine(teamBInnings);

  if (input.showYetToBat) {
    if (teamAScoreLine == null && teamBInnings.length > 0) {
      teamAScoreLine = MATCH_LIST_YET_TO_BAT_LABEL;
    }
    if (teamBScoreLine == null && teamAInnings.length > 0) {
      teamBScoreLine = MATCH_LIST_YET_TO_BAT_LABEL;
    }
  }

  return { teamAScoreLine, teamBScoreLine };
}

/** One row on GET /tournaments/:id/matches. */
export interface MatchListItem {
  id: string;
  tournamentId: string;
  matchCode: string | null;
  state: MatchStateType;
  displayState: MatchCardDisplayState;
  matchDate: string | null;
  startTime: string | null;
  /** Cumulative pre-live delay in minutes. */
  delayMinutes: number;
  teamA: MatchListTeamView;
  teamB: MatchListTeamView;
  groundLocation: string | null;
  /** Match ground geofence — used to open Maps from the list card. */
  geofenceLat: number | null;
  geofenceLng: number | null;
  /** ACC ground-setup responsibility (§27); null on older fixtures. */
  homeAway: HomeAway | null;
  /** Human result line, e.g. "Mumbai Mavericks won by 15 runs". Null until scoring finishes. */
  resultSummary: string | null;
  /** Winning team id when decided; null for no-result / unfinished. */
  winningTeamId: string | null;
  /** True when the fixture ended as No Result (tie / abandoned with no winner). */
  isNoResult: boolean;
  liveScore: MatchLiveScoreSummary | null;
  completedAt: string | null;
  /** True when the fixture was soft-deleted (admin-only on tournament Matches tab). */
  isDeleted?: boolean;
  deletedAt?: string | null;
  deletedByName?: string | null;
  /** Server-resolved: Admin / Club Manager on upcoming fixtures only. */
  canEdit?: boolean;
  /** Server-resolved: upcoming or finished fixtures; never knockout. */
  canDelete?: boolean;
  /** Group-stage fixture group; null for knockout bracket matches and non-group formats. */
  groupId: string | null;
  /** Group display name when `groupId` is set. */
  groupName: string | null;
}

/** True when the match card is in the pre-live Scheduled bucket (upcoming). */
export function isUpcomingMatchForScheduleManagement(state: MatchStateType): boolean {
  return deriveMatchCardDisplayState(state) === MatchCardDisplayState.Scheduled;
}

const COMPLETED_STATES: MatchStateType[] = [
  MatchState.Completed,
  MatchState.ScorecardLocked,
  MatchState.NoResult,
];

const LIVE_STATES: MatchStateType[] = LIVE_MATCH_STATES;

/**
 * States a fixture may be soft-deleted from: the pre-live Scheduled bucket,
 * finished results, and Cancelled. `SCORECARD_LOCKED` is excluded because a
 * confirmed scorecard is only correctable under §13.2, and Live / Rain Interrupted
 * are excluded because deleting mid-session has no defined scorer/overlay teardown.
 */
export function isDeletableMatchState(state: MatchStateType): boolean {
  return (
    isUpcomingMatchForScheduleManagement(state) ||
    state === MatchState.Completed ||
    state === MatchState.NoResult ||
    state === MatchState.Cancelled
  );
}

/** True when a delete needs the stats-impact warning (a scorecard exists). */
export function isScoredMatchState(state: MatchStateType): boolean {
  return state === MatchState.Completed || state === MatchState.NoResult;
}

/** Chronological sort key: `startTime` when set, otherwise noon UTC on `matchDate`. */
export function parseMatchSortInstant(
  match: Pick<MatchListItem, 'startTime' | 'matchDate'>,
): number {
  if (match.startTime) {
    return Date.parse(match.startTime);
  }
  if (match.matchDate) {
    return Date.parse(`${match.matchDate}T12:00:00.000Z`);
  }
  return Number.MAX_SAFE_INTEGER;
}

/** Raw machine state → card bucket (COMPLETED, LIVE, CANCELLED, or SCHEDULED). */
export function deriveMatchCardDisplayState(state: MatchStateType): MatchCardDisplayState {
  if (LIVE_STATES.includes(state)) {
    return MatchCardDisplayState.Live;
  }
  if (state === MatchState.Cancelled) {
    return MatchCardDisplayState.Cancelled;
  }
  if (COMPLETED_STATES.includes(state)) {
    return MatchCardDisplayState.Completed;
  }
  return MatchCardDisplayState.Scheduled;
}

export type MatchListSortDirection = 'asc' | 'desc';

/** Matches tab sort modes (Sort Matches sheet). */
export const MatchListSortMode = {
  ByStatus: 'BY_STATUS',
  ByDate: 'BY_DATE',
  ByWinLoss: 'BY_WIN_LOSS',
} as const;
export type MatchListSortMode =
  (typeof MatchListSortMode)[keyof typeof MatchListSortMode];

export interface MatchListSortPreference {
  mode: MatchListSortMode;
  /** Used when {@link MatchListSortMode.ByDate}. */
  dateDirection: MatchListSortDirection;
}

export const DEFAULT_MATCH_LIST_SORT: MatchListSortPreference = {
  mode: MatchListSortMode.ByStatus,
  dateDirection: 'asc',
};

export function isDefaultMatchListSort(sort: MatchListSortPreference): boolean {
  return sort.mode === MatchListSortMode.ByStatus;
}

export function matchListSortAccessibilityLabel(sort: MatchListSortPreference): string {
  if (sort.mode === MatchListSortMode.ByStatus) {
    return 'By Match Status';
  }
  if (sort.mode === MatchListSortMode.ByWinLoss) {
    return 'By Win/Loss';
  }
  return sort.dateDirection === 'asc' ? 'By Date, oldest first' : 'By Date, newest first';
}

export function matchListSortToastLabel(sort: MatchListSortPreference): string {
  if (sort.mode === MatchListSortMode.ByStatus) {
    return 'By Match Status';
  }
  if (sort.mode === MatchListSortMode.ByWinLoss) {
    return 'By Win/Loss';
  }
  return sort.dateDirection === 'asc' ? 'Oldest first' : 'Newest first';
}

/**
 * Sort by match datetime; `id` breaks ties for stable ordering.
 * `asc` = oldest first (default); `desc` = newest first.
 */
export function sortMatchesForDisplay(
  matches: readonly MatchListItem[],
  direction: MatchListSortDirection = 'asc',
): MatchListItem[] {
  const sign = direction === 'desc' ? -1 : 1;
  return [...matches].sort((a, b) => {
    const instantDiff = parseMatchSortInstant(a) - parseMatchSortInstant(b);
    if (instantDiff !== 0) {
      return sign * instantDiff;
    }
    return sign * a.id.localeCompare(b.id);
  });
}

/** Status group order for the default Matches tab sort. */
function matchStatusSortRank(state: MatchStateType): number {
  const bucket = deriveMatchCardDisplayState(state);
  if (bucket === MatchCardDisplayState.Live) {
    return 0;
  }
  if (bucket === MatchCardDisplayState.Scheduled) {
    return 1;
  }
  if (bucket === MatchCardDisplayState.Completed) {
    return 2;
  }
  return 3; // Cancelled
}

/**
 * Default "By Match Status" order:
 * Live (incl. Rain Interrupted) → Scheduled (incl. Delayed) → Completed → Cancelled.
 * Live / Scheduled: soonest first. Completed / Cancelled: most recent first.
 */
export function sortMatchesByStatus(
  matches: readonly MatchListItem[],
): MatchListItem[] {
  return [...matches].sort((a, b) => {
    const rankDiff = matchStatusSortRank(a.state) - matchStatusSortRank(b.state);
    if (rankDiff !== 0) {
      return rankDiff;
    }
    const bucket = deriveMatchCardDisplayState(a.state);
    const instantDiff = parseMatchSortInstant(a) - parseMatchSortInstant(b);
    if (bucket === MatchCardDisplayState.Completed || bucket === MatchCardDisplayState.Cancelled) {
      if (instantDiff !== 0) {
        return -instantDiff; // most recent first
      }
    } else if (instantDiff !== 0) {
      return instantDiff; // soonest / earliest first
    }
    return a.id.localeCompare(b.id);
  });
}

/** Win/Loss buckets for a selected team. */
function matchWinLossSortRank(
  match: MatchListItem,
  teamId: string,
): number {
  if (
    match.state === MatchState.Completed ||
    match.state === MatchState.ScorecardLocked ||
    match.state === MatchState.NoResult
  ) {
    if (match.isNoResult || match.state === MatchState.NoResult || match.winningTeamId == null) {
      return 2; // Ties / No result
    }
    if (match.winningTeamId === teamId) {
      return 0; // Wins
    }
    return 1; // Losses
  }
  if (match.state === MatchState.Cancelled) {
    return 3;
  }
  return 4; // Not yet played (Live / Scheduled / Delayed / …)
}

/**
 * "By Win/Loss" for a selected team:
 * Wins → Losses → Ties/No result → Cancelled → not yet played.
 * Finished groups: most recent first. Not-yet-played: soonest first.
 */
export function sortMatchesByWinLoss(
  matches: readonly MatchListItem[],
  teamId: string,
): MatchListItem[] {
  return [...matches].sort((a, b) => {
    const rankDiff = matchWinLossSortRank(a, teamId) - matchWinLossSortRank(b, teamId);
    if (rankDiff !== 0) {
      return rankDiff;
    }
    const aNotPlayed = matchWinLossSortRank(a, teamId) === 4;
    const instantDiff = parseMatchSortInstant(a) - parseMatchSortInstant(b);
    if (instantDiff !== 0) {
      return aNotPlayed ? instantDiff : -instantDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

/** Apply the Matches tab sort preference (after team/group filters). */
export function sortMatchesForTournamentTab(
  matches: readonly MatchListItem[],
  sort: MatchListSortPreference,
  selectedTeamId: string | null,
): MatchListItem[] {
  if (sort.mode === MatchListSortMode.ByDate) {
    return sortMatchesForDisplay(matches, sort.dateDirection);
  }
  if (sort.mode === MatchListSortMode.ByWinLoss && selectedTeamId != null) {
    return sortMatchesByWinLoss(matches, selectedTeamId);
  }
  return sortMatchesByStatus(matches);
}

/** Assign display buckets and sort chronologically (date, then time). */
export function prepareMatchListForDisplay(
  matches: readonly Omit<MatchListItem, 'displayState'>[],
): MatchListItem[] {
  const enriched: MatchListItem[] = matches.map((match) => ({
    ...match,
    displayState: deriveMatchCardDisplayState(match.state),
  }));
  return sortMatchesForDisplay(enriched);
}

/** True when either side of the fixture is the given team. */
export function matchInvolvesTeam(
  match: Pick<MatchListItem, 'teamA' | 'teamB'>,
  teamId: string,
): boolean {
  return match.teamA.id === teamId || match.teamB.id === teamId;
}

/** Filter to one team's fixtures; null/undefined teamId returns all matches. */
export function filterMatchListByTeam(
  matches: readonly MatchListItem[],
  teamId: string | null | undefined,
): MatchListItem[] {
  if (!teamId) {
    return [...matches];
  }
  return matches.filter((match) => matchInvolvesTeam(match, teamId));
}

/** Sentinel values for the tournament Matches tab group filter dropdown. */
export const MATCH_LIST_GROUP_FILTER = {
  All: 'all',
  Knockout: 'knockout',
} as const;

export type MatchListGroupFilterValue =
  | typeof MATCH_LIST_GROUP_FILTER.All
  | typeof MATCH_LIST_GROUP_FILTER.Knockout
  | string;

/**
 * Filter by group on the tournament Matches tab.
 * `all` / null / undefined → no filter; `knockout` → fixtures with no group (bracket).
 */
export function filterMatchListByGroup(
  matches: readonly MatchListItem[],
  groupFilter: MatchListGroupFilterValue | null | undefined,
): MatchListItem[] {
  if (!groupFilter || groupFilter === MATCH_LIST_GROUP_FILTER.All) {
    return [...matches];
  }
  if (groupFilter === MATCH_LIST_GROUP_FILTER.Knockout) {
    return matches.filter((match) => match.groupId == null);
  }
  return matches.filter((match) => match.groupId === groupFilter);
}

/** Apply team then group filters (additive, client-side). */
export function filterMatchList(
  matches: readonly MatchListItem[],
  filters: {
    teamId?: string | null;
    groupFilter?: MatchListGroupFilterValue | null;
  },
): MatchListItem[] {
  return filterMatchListByGroup(filterMatchListByTeam(matches, filters.teamId), filters.groupFilter);
}

/**
 * Cancelled match card — show the secondary Details CTA beside Scorecard.
 * Admin / Club Manager, or a CONFIRMED registrant in this tournament
 * (`Registration.tournamentId` + `Registration.userId`, same model as registered-players list).
 */
export function canViewCancelledMatchDetails(input: {
  role: UserRole | undefined;
  registrationStatus: RegistrationStatusType | null | undefined;
}): boolean {
  if (input.role !== undefined && canViewAdminUsersDirectory(input.role)) {
    return true;
  }
  return input.registrationStatus === RegistrationStatus.Confirmed;
}
