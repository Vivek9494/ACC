import type { CaptainFeaturedMatchSummary, CaptainPendingManOfMatch } from './captain';
import type { JerseySize } from './jersey-size';
import { UserRole } from './auth';
import { Permission, PERMISSION_MATRIX, type BallType } from './rbac';
import type {
  PlayerRegistrationRole,
  RegistrationPlayerType,
} from './registration';
import type {
  PlayerProfileCareerStats,
  PlayerProfileTournamentSummary,
  PlayerProfileYearSummary,
} from './player-profile';
import type { ScorerStartableMatch } from './player';
import type { PendingScorecardConfirmationCardView } from './scorecard';

/** Admin dashboard aggregate counts (GET /admin/overview). */
export interface AdminOverview {
  provinceCount: number;
  centerCount: number;
  /** Non-deleted tournaments in COMPLETED state. */
  completedTournamentCount: number;
  totalUserCount: number;
  tournamentCount: number;
  matchesTodayCount: number;
  pendingApprovalsCount: number;
  /** Currently live fixtures the Admin may see (same visibility rules as other role homes). */
  liveMatches: CaptainFeaturedMatchSummary[];
  /** Fixtures in the next 7 days, soonest→latest. */
  upcomingMatches: CaptainFeaturedMatchSummary[];
  /**
   * Active per-match Scorer grant for this Admin (e.g. historical backfill).
   * Same resume card Player/Captain dashboards use.
   */
  scorerMatch: ScorerStartableMatch | null;
  /** Winning-captain MoM pick when this Admin is also Captain/VC of that team. */
  pendingManOfMatch: CaptainPendingManOfMatch | null;
  /** Own-team scorecard confirmations when this Admin is also Captain/VC. */
  pendingScorecardConfirmations: PendingScorecardConfirmationCardView[];
}

/** One center row in Admin users-by-geography. */
export interface AdminUsersByGeographyCenter {
  centerId: string;
  name: string;
  /** Non-deleted users registered to this center. */
  userCount: number;
}

/** One province accordion row with nested centers. */
export interface AdminUsersByGeographyProvince {
  provinceId: string;
  name: string;
  /** Sum of nested center user counts. */
  userCount: number;
  centers: AdminUsersByGeographyCenter[];
}

/** Admin dashboard: all non-deleted users grouped by province → center. */
export interface AdminUsersByGeography {
  provinces: AdminUsersByGeographyProvince[];
}

/** One day on the Admin password-reset OTP analytics graph. */
export interface AdminPasswordResetOtpDayCount {
  /** UTC calendar day `YYYY-MM-DD`. */
  date: string;
  /** Total password-reset OTP SMS sends that UTC day. */
  count: number;
}

/** Daily series for a requested inclusive UTC date range. */
export interface AdminPasswordResetOtpDailySeries {
  fromDate: string;
  toDate: string;
  days: AdminPasswordResetOtpDayCount[];
}

/** One user row when drilling into a UTC day on the OTP graph. */
export interface AdminPasswordResetOtpDayUser {
  userId: string;
  firstName: string;
  lastName: string;
  profilePhotoUrl: string | null;
  /** Full E.164 — Admin-only analytics. */
  mobileNumber: string;
  /** OTPs sent to this user on that UTC day. */
  count: number;
}

export interface AdminPasswordResetOtpDayUsers {
  /** UTC calendar day `YYYY-MM-DD`. */
  date: string;
  users: AdminPasswordResetOtpDayUser[];
}

/** Display labels for platform / scoped roles on admin user screens. */
export const ADMIN_USER_ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.Admin]: 'Admin',
  [UserRole.ClubManager]: 'Club Manager',
  [UserRole.CenterSevak]: 'Center Sevak',
  [UserRole.Captain]: 'Captain',
  [UserRole.ViceCaptain]: 'Vice Captain',
  [UserRole.Manager]: 'Manager',
  [UserRole.Player]: 'Player',
};

/** Default page size for GET /admin/users. */
export const ADMIN_USERS_PAGE_SIZE = 20;

/** Max page size for GET /admin/users. */
export const ADMIN_USERS_PAGE_SIZE_MAX = 50;

/** User with a birthday today (GET /admin/birthdays/today). */
export type { BirthdayUserSummary, TodayBirthdayUserSummary } from './birthdays';

/** Row on the admin user directory (PII masked server-side for non-admin requesters). */
export interface AdminUserSummary {
  id: string;
  firstName: string;
  lastName: string;
  maskedMobileNumber: string;
  /** Full E.164 mobile — included only for platform Admin / Club Manager directory viewers. */
  mobileNumber?: string;
  profilePhotoUrl: string | null;
  isActive: boolean;
  /**
   * True when `passwordResetLockedAt` is set and still within the 24h lock window.
   * Past 24h (or cleared) → false even if the timestamp column is stale.
   */
  isLocked: boolean;
  /**
   * @deprecated Always `[platformRole]`; kept for older mobile builds. Tournament-scoped
   * Captain / Vice Captain / Manager assignments are never included.
   */
  roles: UserRole[];
  /** Platform `User.role` (distinct from scoped role assignments). */
  platformRole: UserRole;
  /** Registration center and its province. */
  centerId: string;
  centerName: string;
  provinceId: string;
  provinceName: string;
  /** Account created (UTC ISO 8601). */
  createdAt: string;
}

/** Scoped role grant with human-readable context for the detail screen. */
export interface AdminUserRoleAssignment {
  role: UserRole;
  tournamentName: string | null;
  teamName: string | null;
  centerName: string | null;
}

/** Read-only admin user detail (GET /admin/users/:id). */
export interface AdminUserDetail extends AdminUserSummary {
  /** Full E.164 mobile — admin detail/edit only. */
  mobileNumber: string;
  email: string;
  /** ISO date YYYY-MM-DD. */
  dateOfBirth: string;
  jerseyNumber: number;
  jerseyName: string | null;
  jerseySize: JerseySize | null;
  /** Latest registration skill ratings (0–10); null when none. */
  battingRating: number | null;
  bowlingRating: number | null;
  fieldingRating: number | null;
  /** Latest registration self-reported role label, e.g. "All-rounder". */
  playerRoleLabel: string | null;
  roleAssignments: AdminUserRoleAssignment[];
  /** True when the user must set a new password before other app access. */
  mustChangePassword: boolean;
  /** UTC ISO 8601 expiry for an admin-issued temporary password; null when not applicable. */
  tempPasswordExpiresAt: string | null;
}

/** Cursor-paginated admin user list (GET /admin/users). */
export interface AdminUsersPage {
  items: AdminUserSummary[];
  nextCursor: string | null;
  /** Users matching every filter (search, geography, role) — across all pages. */
  totalCount: number;
  /**
   * Users per platform `User.role` matching search + geography, ignoring the role
   * filter (so role tabs/cards keep their counts while one role is selected).
   */
  roleCounts: Partial<Record<UserRole, number>>;
}

/** Query params for GET /admin/users. */
export interface ListAdminUsersParams {
  q?: string;
  /** Filter to users whose platform `User.role` matches (one of {@link ADMIN_PLATFORM_ROLES}). */
  role?: UserRole;
  /** Filter to users whose registration center is in this province. */
  provinceId?: string;
  /** Filter to users whose registration center matches (implies province when both sent). */
  centerId?: string;
  cursor?: string;
  limit?: number;
}

/** Body for PATCH /admin/users/:id/status. */
export interface UpdateAdminUserStatusRequest {
  isActive: boolean;
}

export interface UpdateAdminUserStatusResponse {
  id: string;
  isActive: boolean;
}

/** Global platform roles stored on `User.role` (Admin create/edit assignable set). */
export const ADMIN_PLATFORM_ROLES: UserRole[] = [
  UserRole.Admin,
  UserRole.ClubManager,
  UserRole.CenterSevak,
  UserRole.Player,
];

/**
 * Roles an admin may assign to `User.role` when creating or editing a user.
 * Captain / Vice Captain / Manager are tournament-scoped via RoleAssignment only
 * (team leadership) — never assignable as a global platform role.
 */
export const ADMIN_ASSIGNABLE_ROLES: UserRole[] = [...ADMIN_PLATFORM_ROLES];

/**
 * Platform roles that show player type + skill ratings on admin user forms.
 * Cap/VC/Manager are not global platform roles; only Player needs these fields here.
 */
export const ADMIN_PLAYING_ROLES: UserRole[] = [UserRole.Player];

export function isAdminPlayingRole(role: UserRole): boolean {
  return ADMIN_PLAYING_ROLES.includes(role);
}

/** Platform roles that may open the system-wide user directory (read-only for Club Manager). */
export function canViewAdminUsersDirectory(role: UserRole): boolean {
  return role === UserRole.Admin || role === UserRole.ClubManager;
}

/** Platform roles that may create, edit, or delete users via admin APIs. */
export function canManageAdminUsers(role: UserRole): boolean {
  return role === UserRole.Admin;
}

/** VIEW_ADMIN_OVERVIEW: OTP analytics and users-by-geography (Admin only). */
export function canViewAdminAnalytics(role: UserRole): boolean {
  return PERMISSION_MATRIX[Permission.VIEW_ADMIN_OVERVIEW].grants.some((grant) => grant.subject === role);
}

/** Roles that receive full E.164 mobile numbers in admin user list/detail payloads. */
export function canViewAdminUserFullMobile(role: UserRole): boolean {
  return canViewAdminUsersDirectory(role);
}

/** Body for PATCH /admin/users/:id (admin profile edit). */
export interface UpdateAdminUserRequest {
  firstName: string;
  lastName: string;
  /** Canadian mobile in E.164 (+1XXXXXXXXXX). */
  mobileNumber: string;
  /** Optional; empty string clears the stored email. */
  email?: string;
  provinceId: string;
  centerId: string;
  /** ISO date YYYY-MM-DD. */
  dateOfBirth: string;
  jerseyNumber: number;
  jerseyName?: string | null;
  /**
   * When omitted, the existing platform role is left unchanged (role changes go
   * through {@link UpdateAdminUserRoleRequest}).
   */
  platformRole?: UserRole;
  /** Applied to the user's most recent registration when present. */
  battingRating?: number | null;
  bowlingRating?: number | null;
  fieldingRating?: number | null;
}

/** Body for PATCH /admin/users/:id/role (Admin Assign a Role sheet). */
export interface UpdateAdminUserRoleRequest {
  platformRole: UserRole;
}

/** Body for POST /admin/users (admin creates a user account). */
export interface CreateAdminUserRequest {
  firstName: string;
  lastName: string;
  /** Canadian mobile in E.164 (+1XXXXXXXXXX). */
  mobileNumber: string;
  /** Platform `User.role`; defaults to Player when omitted. */
  platformRole: UserRole;
  email?: string;
  provinceId: string;
  centerId: string;
  /** ISO date YYYY-MM-DD. */
  dateOfBirth?: string;
  jerseyNumber?: number;
  jerseyName?: string | null;
  /** Leather registration player type — stored when the user later registers. */
  playerRole?: PlayerRegistrationRole | null;
  playerType?: RegistrationPlayerType | null;
  battingRating?: number | null;
  bowlingRating?: number | null;
  fieldingRating?: number | null;
}

/** Response from POST /admin/users — includes a one-time temporary password. */
export interface CreateAdminUserResponse {
  user: AdminUserDetail;
  /** Plaintext shown once to the admin — never stored or logged server-side. */
  temporaryPassword: string;
  /** UTC ISO 8601 — when the temporary password stops working. */
  expiresAt: string;
}

/** One-time response from POST /admin/users/:id/temporary-password. */
export interface GenerateTemporaryPasswordResponse {
  /** Plaintext shown once to the admin — never stored or logged server-side. */
  temporaryPassword: string;
  /** UTC ISO 8601 — when the temporary password stops working. */
  expiresAt: string;
}

/** Career stats for GET /admin/users/:id/stats (ball-type scoped). */
export interface AdminUserPlayerStatsView {
  ballType: BallType;
  ballTypeLabel: string;
  /** Show Leather tab when the player played or registered for a leather tournament. */
  hasLeatherParticipation: boolean;
  career: PlayerProfileCareerStats;
  byYear: PlayerProfileYearSummary[];
  byTournament: PlayerProfileTournamentSummary[];
  showStumpingsCard: boolean;
}

/** Human-readable time remaining until a temporary password expires. */
export function formatAdminTempPasswordTimeRemaining(
  expiresAtIso: string,
  nowMs: number = Date.now(),
): string | null {
  const ms = new Date(expiresAtIso).getTime() - nowMs;
  if (ms <= 0) {
    return null;
  }
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days >= 1) {
    return `${days} day${days === 1 ? '' : 's'} remaining`;
  }
  if (hours >= 1) {
    return `${hours} hour${hours === 1 ? '' : 's'} remaining`;
  }
  const minutes = Math.max(1, Math.floor(ms / (1000 * 60)));
  return `${minutes} minute${minutes === 1 ? '' : 's'} remaining`;
}

/** Whether an admin-issued temporary password is still within its expiry window. */
export function isAdminTempPasswordActive(
  mustChangePassword: boolean,
  tempPasswordExpiresAt: string | null,
  nowMs: number = Date.now(),
): boolean {
  if (!mustChangePassword || tempPasswordExpiresAt == null) {
    return false;
  }
  return new Date(tempPasswordExpiresAt).getTime() > nowMs;
}
