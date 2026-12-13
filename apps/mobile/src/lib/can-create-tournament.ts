import { isProvinceExempt, type AuthUser, UserRole } from '@acc/types';

/** Shown when a role-eligible user cannot create because their profile has no province. */
export const NO_PROVINCE_CREATE_MESSAGE =
  'Your profile has no province. Please contact an admin.';

/** Roles permitted to open the Add Tournament flow (backend enforces per-type RBAC). */
export function canCreateTournamentRole(user: AuthUser | null | undefined): boolean {
  if (!user) {
    return false;
  }
  if (user.role === UserRole.Admin || user.role === UserRole.ClubManager) {
    return true;
  }
  if (user.role === UserRole.CenterSevak) {
    return true;
  }
  return (user.centerSevakCenterIds?.length ?? 0) > 0;
}

/**
 * True when the user may open create-tournament.
 * Province is only a UX hint — do not hard-block on stale/missing client province.
 * Use {@link shouldWarnMissingProvince} before showing the no-province alert.
 */
export function canCreateTournament(user: AuthUser | null | undefined): boolean {
  return canCreateTournamentRole(user);
}

/**
 * Show the "no province" alert only when auth is ready, the user was loaded from
 * the server this session, they are not ADMIN, and provinceId is still missing.
 */
export function shouldWarnMissingProvince(
  user: AuthUser | null | undefined,
  options: { isAuthReady: boolean; userFromServer: boolean },
): boolean {
  if (!options.isAuthReady || !options.userFromServer) {
    return false;
  }
  if (!canCreateTournamentRole(user) || isProvinceExempt(user)) {
    return false;
  }
  return !user?.provinceId;
}
