/**
 * Manual Match Detail status updates — Delayed / Rain / Cancel / restore.
 * Scheduled→Live and Live→Completed stay on the scoring flow.
 */

import { type AuthUser, UserRole } from './auth';
import { MatchState, type MatchState as MatchStateType } from './match';
import {
  isCaptainOrViceOfMatchTeam,
  type MatchTeamSides,
} from './team-access';

/** 403 when a non–match-team actor tries a captain-only status path. */
export const MATCH_STATUS_OWN_TEAM_FORBIDDEN_MESSAGE =
  'You can only update matches of your own team.';

/** Badge / sheet surface for the six displayed statuses. */
export type MatchStatusDisplayKey =
  | 'SCHEDULED'
  | 'LIVE'
  | 'RAIN_INTERRUPTED'
  | 'DELAYED'
  | 'CANCELLED'
  | 'COMPLETED';

export const MATCH_STATUS_DISPLAY_LABELS: Record<MatchStatusDisplayKey, string> = {
  SCHEDULED: 'Scheduled',
  LIVE: 'Live',
  RAIN_INTERRUPTED: 'Rain Interrupted',
  DELAYED: 'Delayed',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

export const MATCH_STATUS_DISPLAY_EMOJI: Record<MatchStatusDisplayKey, string> = {
  SCHEDULED: '📅',
  LIVE: '🔴',
  RAIN_INTERRUPTED: '🌧️',
  DELAYED: '⏳',
  CANCELLED: '🚫',
  COMPLETED: '✅',
};

/** Map stored MatchState → card badge (intermediate pre-live → Scheduled). */
export function resolveMatchStatusDisplayKey(state: MatchStateType): MatchStatusDisplayKey {
  switch (state) {
    case MatchState.Live:
      return 'LIVE';
    case MatchState.RainInterrupted:
      return 'RAIN_INTERRUPTED';
    case MatchState.Delayed:
      return 'DELAYED';
    case MatchState.Cancelled:
      return 'CANCELLED';
    case MatchState.Completed:
    case MatchState.NoResult:
    case MatchState.ScorecardLocked:
      return 'COMPLETED';
    default:
      return 'SCHEDULED';
  }
}

/** Targets the Match Status sheet may offer (manual path only). */
export type ManualMatchStatusTarget =
  | typeof MatchState.Delayed
  | typeof MatchState.Scheduled
  | typeof MatchState.RainInterrupted
  | typeof MatchState.Live
  | typeof MatchState.Cancelled;

export interface ManualMatchStatusOption {
  status: ManualMatchStatusTarget;
  displayKey: MatchStatusDisplayKey;
  label: string;
  description: string;
  /** Sheet shows resume copy for Live from Rain. */
  resumeLive?: boolean;
  requiresReason?: boolean;
  destructive?: boolean;
}

const OPTION_DELAYED: ManualMatchStatusOption = {
  status: MatchState.Delayed,
  displayKey: 'DELAYED',
  label: 'Delayed',
  description: 'Start time is pushed back',
};

const OPTION_SCHEDULED: ManualMatchStatusOption = {
  status: MatchState.Scheduled,
  displayKey: 'SCHEDULED',
  label: 'Scheduled',
  description: 'Match will go ahead as scheduled',
};

const OPTION_RAIN: ManualMatchStatusOption = {
  status: MatchState.RainInterrupted,
  displayKey: 'RAIN_INTERRUPTED',
  label: 'Rain Interrupted',
  description: 'Pause play due to rain',
};

const OPTION_RESUME: ManualMatchStatusOption = {
  status: MatchState.Live,
  displayKey: 'LIVE',
  label: 'Live',
  description: 'Continue from where play stopped',
  resumeLive: true,
};

const OPTION_CANCELLED: ManualMatchStatusOption = {
  status: MatchState.Cancelled,
  displayKey: 'CANCELLED',
  label: 'Cancelled',
  description: "Match won't be played",
  requiresReason: true,
  destructive: true,
};

/**
 * Sheet options for the current stored state.
 * Playing XI Locked / Toss Completed: Cancelled only (Delayed is Scheduled → Delayed only).
 */
export function getManualMatchStatusOptions(state: MatchStateType): ManualMatchStatusOption[] {
  if (state === MatchState.Delayed) {
    return [OPTION_SCHEDULED, OPTION_CANCELLED];
  }
  if (state === MatchState.Live) {
    return [OPTION_RAIN, OPTION_CANCELLED];
  }
  if (state === MatchState.RainInterrupted) {
    return [OPTION_RESUME, OPTION_CANCELLED];
  }
  if (state === MatchState.Scheduled) {
    return [OPTION_DELAYED, OPTION_CANCELLED];
  }
  if (state === MatchState.PlayingXiLocked || state === MatchState.TossCompleted) {
    return [OPTION_CANCELLED];
  }
  return [];
}

export function isMatchStatusOrganizer(
  user: AuthUser | null | undefined,
  tournamentCreatedByUserId: string | null | undefined,
): boolean {
  if (!user) {
    return false;
  }
  if (user.role === UserRole.Admin || user.role === UserRole.ClubManager) {
    return true;
  }
  return Boolean(tournamentCreatedByUserId && user.id === tournamentCreatedByUserId);
}

/** Delayed / restore Scheduled / Cancelled — organizers + Admin only. */
export function canApplyOrganizerManualStatus(
  user: AuthUser | null | undefined,
  tournamentCreatedByUserId: string | null | undefined,
): boolean {
  return isMatchStatusOrganizer(user, tournamentCreatedByUserId);
}

/**
 * Rain Interrupted / Resume Live — assigned scorer + organizers + Admin.
 * `isAssignedScorer` must be computed by the caller from active grants.
 */
export function canApplyScorerManualStatus(
  user: AuthUser | null | undefined,
  tournamentCreatedByUserId: string | null | undefined,
  isAssignedScorer: boolean,
): boolean {
  if (isMatchStatusOrganizer(user, tournamentCreatedByUserId)) {
    return true;
  }
  return Boolean(user && isAssignedScorer);
}

/** Organizer path or captain/VC of Team A / Team B in this match. */
export function canApplyMatchTeamCaptainManualStatus(
  user: AuthUser | null | undefined,
  match: MatchTeamSides | null | undefined,
): boolean {
  if (!match) {
    return false;
  }
  return isCaptainOrViceOfMatchTeam(user, match);
}

/** User may apply at least one manual status in some state (organizer, assigned scorer, or match captain/VC). */
export function canManageMatchStatus(
  user: AuthUser | null | undefined,
  tournamentCreatedByUserId: string | null | undefined,
  isAssignedScorer: boolean,
  match?: MatchTeamSides | null,
): boolean {
  return (
    canApplyScorerManualStatus(user, tournamentCreatedByUserId, isAssignedScorer) ||
    canApplyMatchTeamCaptainManualStatus(user, match)
  );
}

/** Options the current user is allowed to pick in the sheet. */
export function filterManualMatchStatusOptionsForUser(
  options: ManualMatchStatusOption[],
  user: AuthUser | null | undefined,
  tournamentCreatedByUserId: string | null | undefined,
  isAssignedScorer: boolean,
  match?: MatchTeamSides | null,
): ManualMatchStatusOption[] {
  const organizerOk = canApplyOrganizerManualStatus(user, tournamentCreatedByUserId);
  const matchCaptainOk = canApplyMatchTeamCaptainManualStatus(user, match);
  const scorerOk = canManageMatchStatus(user, tournamentCreatedByUserId, isAssignedScorer, match);
  const delayCancelOk = organizerOk || matchCaptainOk;
  return options.filter((opt) => {
    if (
      opt.status === MatchState.Delayed ||
      opt.status === MatchState.Scheduled ||
      opt.status === MatchState.Cancelled
    ) {
      return delayCancelOk;
    }
    return scorerOk;
  });
}

export function canShowUpdateMatchStatusButton(input: {
  state: MatchStateType;
  user: AuthUser | null | undefined;
  tournamentCreatedByUserId: string | null | undefined;
  isAssignedScorer: boolean;
  match?: MatchTeamSides | null;
}): boolean {
  const options = filterManualMatchStatusOptionsForUser(
    getManualMatchStatusOptions(input.state),
    input.user,
    input.tournamentCreatedByUserId,
    input.isAssignedScorer,
    input.match,
  );
  return options.length > 0;
}

export interface UpdateManualMatchStatusRequest {
  status: ManualMatchStatusTarget;
  reason?: string | null;
}

/** Server-side blockers for a manual status change (empty = allowed). */
export function getManualMatchStatusBlockers(input: {
  currentState: MatchStateType;
  targetStatus: ManualMatchStatusTarget;
  reason?: string | null;
  user: AuthUser;
  tournamentCreatedByUserId: string | null | undefined;
  isAssignedScorer: boolean;
  /** Prefer DB-resolved flag on the API; client may omit and use {@link match}. */
  isMatchTeamCaptain?: boolean;
  match?: MatchTeamSides | null;
}): string[] {
  const {
    currentState,
    targetStatus,
    reason,
    user,
    tournamentCreatedByUserId,
    isAssignedScorer,
    match,
  } = input;
  const reasons: string[] = [];

  if (currentState === targetStatus) {
    reasons.push(`Match is already ${MATCH_STATUS_DISPLAY_LABELS[resolveMatchStatusDisplayKey(targetStatus)]}.`);
    return reasons;
  }

  const organizerOk = canApplyOrganizerManualStatus(user, tournamentCreatedByUserId);
  const matchCaptainOk =
    input.isMatchTeamCaptain === true ||
    canApplyMatchTeamCaptainManualStatus(user, match);
  const scorerOk =
    canApplyScorerManualStatus(user, tournamentCreatedByUserId, isAssignedScorer) ||
    matchCaptainOk;
  const delayCancelOk = organizerOk || matchCaptainOk;

  if (
    targetStatus === MatchState.Delayed ||
    targetStatus === MatchState.Scheduled ||
    targetStatus === MatchState.Cancelled
  ) {
    if (!delayCancelOk) {
      reasons.push(MATCH_STATUS_OWN_TEAM_FORBIDDEN_MESSAGE);
    }
  } else if (!scorerOk) {
    reasons.push(MATCH_STATUS_OWN_TEAM_FORBIDDEN_MESSAGE);
  }

  if (targetStatus === MatchState.Delayed && currentState !== MatchState.Scheduled) {
    reasons.push('Only a scheduled match can be delayed.');
  }

  if (targetStatus === MatchState.Scheduled && currentState !== MatchState.Delayed) {
    reasons.push('Only a delayed match can be restored to scheduled.');
  }

  if (targetStatus === MatchState.RainInterrupted && currentState !== MatchState.Live) {
    reasons.push('Only a live match can be rain interrupted.');
  }

  if (targetStatus === MatchState.Live && currentState !== MatchState.RainInterrupted) {
    reasons.push('Only a rain-interrupted match can be resumed.');
  }

  if (targetStatus === MatchState.Cancelled) {
    const cancellable =
      currentState === MatchState.Scheduled ||
      currentState === MatchState.PlayingXiLocked ||
      currentState === MatchState.TossCompleted ||
      currentState === MatchState.Delayed ||
      currentState === MatchState.Live ||
      currentState === MatchState.RainInterrupted;
    if (!cancellable) {
      reasons.push('This match cannot be cancelled from its current status.');
    }
    const trimmed = reason?.trim() ?? '';
    if (trimmed.length < 5) {
      reasons.push('Please enter a reason for cancelling.');
    }
  }

  return reasons;
}
