import { UserRole, type AuthUser } from './auth';
import { TOURNAMENT_FORM_MESSAGES } from './tournament-validation';

/** Actor fields needed for province policy (AuthUser or narrower stubs in tests). */
export type TournamentProvinceViewer = Pick<AuthUser, 'id' | 'role'> & {
  provinceId?: string | null;
};

export type TournamentProvinceContext = {
  provinceId: string | null;
};

/** Only ADMIN bypasses province locking. */
export function isProvinceExempt(
  user: Pick<TournamentProvinceViewer, 'role'> | null | undefined,
): boolean {
  return user?.role === UserRole.Admin;
}

/**
 * Province written on create.
 * ADMIN must supply an active provinceId; everyone else is forced to their own.
 */
export function resolveCreateProvinceId(
  user: TournamentProvinceViewer,
  requestedProvinceId: string | null | undefined,
): string {
  if (isProvinceExempt(user)) {
    const requested = requestedProvinceId?.trim() ?? '';
    if (!requested) {
      throw new Error(TOURNAMENT_FORM_MESSAGES.province.required);
    }
    return requested;
  }
  const own = user.provinceId?.trim() ?? '';
  if (!own) {
    throw new Error('User profile has no province');
  }
  return own;
}

/**
 * Read access for a tournament.
 * Guests always true; ADMIN always true; same province or participant otherwise.
 * NULL tournament province: only ADMIN or participant.
 */
export function canViewTournament(args: {
  viewer: TournamentProvinceViewer | null;
  tournament: TournamentProvinceContext;
  isParticipant: boolean;
}): boolean {
  const { viewer, tournament, isParticipant } = args;
  if (viewer == null) {
    return true;
  }
  if (isProvinceExempt(viewer)) {
    return true;
  }
  if (isParticipant) {
    return true;
  }
  if (tournament.provinceId == null) {
    return false;
  }
  return tournament.provinceId === viewer.provinceId;
}
