import { type AuthUser, type TeamLeadAssignment, UserRole } from './auth';

/** Captain, Vice-Captain, or Manager — per-team roles that share the favourites shortlist. */
export function isTeamFavouritesLeadRole(role: UserRole): boolean {
  return (
    role === UserRole.Captain ||
    role === UserRole.ViceCaptain ||
    role === UserRole.Manager
  );
}

/**
 * True when the user holds Captain, Vice-Captain, or Manager for a team in the tournament.
 * Pass `teamId` to require a specific team.
 */
export function hasTeamFavouritesLeadInTournament(
  user: AuthUser | null | undefined,
  tournamentId: string,
  teamId?: string,
): boolean {
  if (!user) {
    return false;
  }
  return (user.teamLeadAssignments ?? []).some(
    (assignment: TeamLeadAssignment) =>
      assignment.tournamentId === tournamentId &&
      isTeamFavouritesLeadRole(assignment.role) &&
      (teamId === undefined || assignment.teamId === teamId),
  );
}

/** Captain or Vice-Captain — the per-team leadership roles that share RBAC. */
export function isTeamLeaderRole(role: UserRole): boolean {
  return role === UserRole.Captain || role === UserRole.ViceCaptain;
}

/**
 * True when the user holds Captain or Vice-Captain for a team in the tournament.
 * Pass `teamId` to require a specific team; omit it for any leadership in the tournament.
 */
export function isCaptainOrViceCaptain(
  user: AuthUser | null | undefined,
  tournamentId: string,
  teamId?: string,
): boolean {
  return hasTeamLeadershipInTournament(user, tournamentId, teamId);
}

/** Alias — same predicate as {@link isCaptainOrViceCaptain}. */
export function hasTeamLeadershipInTournament(
  user: AuthUser | null | undefined,
  tournamentId: string,
  teamId?: string,
): boolean {
  if (!user) {
    return false;
  }
  return (user.teamLeadAssignments ?? []).some(
    (assignment: TeamLeadAssignment) =>
      assignment.tournamentId === tournamentId &&
      isTeamLeaderRole(assignment.role) &&
      (teamId === undefined || assignment.teamId === teamId),
  );
}

/**
 * True when the user may open tournament player profiles (Team Detail → View Profile).
 * Cap / VC / Manager (any team in the tournament) and Admin / Club Managers — cross-team.
 */
export function canViewTournamentPlayerProfiles(
  user: AuthUser | null | undefined,
  tournamentId: string,
): boolean {
  if (!user) {
    return false;
  }
  if (user.role === UserRole.Admin || user.role === UserRole.ClubManager) {
    return true;
  }
  return hasTeamFavouritesLeadInTournament(user, tournamentId);
}

/**
 * True when the viewer may receive teammates' mobile numbers on a team roster.
 * Admin / Club Manager: all teams. Roster managers (e.g. Center Sevak on an
 * eligible Center-level tournament): teams they can add/remove on.
 * Everyone else: only when they are a member of that team
 * (`isMemberOfTeam` from TeamMembership — server must resolve this; never trust the client alone).
 */
export function canViewTeamRosterMobileNumbers(
  user: AuthUser | null | undefined,
  isMemberOfTeam: boolean,
  canManageRoster = false,
): boolean {
  if (!user) {
    return false;
  }
  if (user.role === UserRole.Admin || user.role === UserRole.ClubManager) {
    return true;
  }
  if (canManageRoster) {
    return true;
  }
  return isMemberOfTeam;
}

/**
 * Optimistic UI gate for Admin / Club Manager Cap-assign surfaces without tournament context.
 * Prefer {@link canAssignTeamLeadershipRoles} + server `canAssignTeamRoles` when tournament is known.
 */
export function canAssignTeamRoles(user: AuthUser | null | undefined): boolean {
  if (!user) {
    return false;
  }
  return user.role === UserRole.Admin || user.role === UserRole.ClubManager;
}

/** Admin or Club Manager — organizer override for Playing 11 verify/confirm (§9.7, §11). */
export function isPlayingXiOrganizer(user: AuthUser | null | undefined): boolean {
  return canAssignTeamRoles(user);
}

/** Match sides used by {@link isCaptainOrViceOfMatchTeam}. */
export type MatchTeamSides = {
  tournamentId: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
};

/**
 * True when the user is Captain or Vice-Captain of Team A or Team B in this match
 * (per-team `teamLeadAssignments` / RoleAssignment — not a global CAPTAIN role alone).
 * Shared by mobile, web-admin, and API authz helpers.
 */
export function isCaptainOrViceOfMatchTeam(
  user: AuthUser | null | undefined,
  match: MatchTeamSides,
): boolean {
  if (!user) {
    return false;
  }
  const teamIds = [match.homeTeamId, match.awayTeamId].filter((id): id is string => Boolean(id));
  return teamIds.some((teamId) => isCaptainOrViceCaptain(user, match.tournamentId, teamId));
}

/**
 * Viewer is on Team A or Team B: rostered there (`myTeamId` = server-resolved TeamMembership
 * from the tournament detail) or Captain/VC of either side.
 */
export function isMatchTeamMember(
  user: AuthUser | null | undefined,
  myTeamId: string | null | undefined,
  match: MatchTeamSides,
): boolean {
  if (!user) {
    return false;
  }
  if (myTeamId && (myTeamId === match.homeTeamId || myTeamId === match.awayTeamId)) {
    return true;
  }
  return isCaptainOrViceOfMatchTeam(user, match);
}

/** Home/Away (ground setup) and reporting time — match organizers and match-team members only. */
export function canViewMatchTeamLogistics(
  user: AuthUser | null | undefined,
  input: { isOrganizer: boolean; isMatchTeamMember: boolean },
): boolean {
  return Boolean(user) && (input.isOrganizer || input.isMatchTeamMember);
}

/** @deprecated Prefer {@link isCaptainOrViceOfMatchTeam}. */
export function isMatchTeamCaptainOrViceCaptain(
  user: AuthUser | null | undefined,
  match: MatchTeamSides,
): boolean {
  return isCaptainOrViceOfMatchTeam(user, match);
}

/**
 * Captain/VC of either team in the match, or Club Manager — see all dropped catches on the live scoring screen.
 */
export function canViewLiveScoringDroppedCatchCard(
  user: AuthUser | null | undefined,
  match: MatchTeamSides,
): boolean {
  if (!user) {
    return false;
  }
  if (user.role === UserRole.ClubManager) {
    return true;
  }
  return isCaptainOrViceOfMatchTeam(user, match);
}

/**
 * Match Detail Scorer assign card — Admin, Club Manager, or Captain/VC of either side.
 * Regular squad players must not see assign/revoke controls.
 */
export function canViewMatchScorerAssignCard(
  user: AuthUser | null | undefined,
  match: MatchTeamSides,
): boolean {
  if (!user) {
    return false;
  }
  if (user.role === UserRole.Admin || user.role === UserRole.ClubManager) {
    return true;
  }
  return isCaptainOrViceOfMatchTeam(user, match);
}
