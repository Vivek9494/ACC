import {
  isDeletableMatchState,
  isUpcomingMatchForScheduleManagement,
  MatchState,
  type AuthUser,
  type MatchState as MatchStateType,
  Permission,
  UserRole,
} from '@acc/types';
import { ForbiddenException } from '@nestjs/common';

import type { PermissionService } from '../authz/permission.service';
import { isCaptainOrViceOfMatchTeam } from '../authz/team-leader.util';
import type { PrismaService } from '../prisma/prisma.service';

export const MATCH_EDIT_OWN_TEAM_FORBIDDEN_MESSAGE =
  'You can only edit matches of your own team.';
export const MATCH_EDIT_SCHEDULED_ONLY_MESSAGE =
  'Only scheduled matches can be edited by team captains.';
export const MATCH_TEAMS_ORGANIZER_ONLY_MESSAGE =
  'Only organizers can change the teams.';

function isPlatformMatchOrganizer(actor: AuthUser): boolean {
  return actor.role === UserRole.Admin || actor.role === UserRole.ClubManager;
}

/**
 * Server gate for editing or soft-deleting a fixture.
 *
 * Admin / Club Manager: edit stays restricted to upcoming fixtures; delete also
 * allows finished results (Completed / No Result) and Cancelled. Knockout
 * fixtures are never deletable because the bracket has already progressed.
 *
 * Captain / Vice-Captain of Team A or Team B (RoleAssignment, DB-checked): edit
 * and delete only while the match is literally {@link MatchState.Scheduled}.
 */
export async function assertCanManageUpcomingMatch(
  permissions: PermissionService,
  prisma: PrismaService,
  actor: AuthUser,
  match: {
    id: string;
    tournamentId: string;
    state: MatchStateType;
    homeTeamId: string | null;
    awayTeamId: string | null;
    bracketId?: string | null;
  },
  permission: typeof Permission.EDIT_MATCH | typeof Permission.DELETE_MATCH,
): Promise<void> {
  const isDelete = permission === Permission.DELETE_MATCH;

  if (isDelete && match.bracketId != null) {
    throw new ForbiddenException({
      message: "Knockout matches can't be deleted",
      error: 'KNOCKOUT_MATCH_NOT_DELETABLE',
    });
  }

  const refs = {
    tournamentId: match.tournamentId,
    matchId: match.id,
  };

  if (isPlatformMatchOrganizer(actor)) {
    const stateAllowed = isDelete
      ? isDeletableMatchState(match.state)
      : isUpcomingMatchForScheduleManagement(match.state);

    if (!stateAllowed) {
      throw new ForbiddenException({
        message: isDelete
          ? 'Only upcoming, completed, no-result, or cancelled matches can be deleted'
          : 'Only upcoming matches can be edited',
        error: 'FORBIDDEN',
      });
    }

    const allowed = await permissions.check(permission, actor, refs);
    if (!allowed) {
      throw new ForbiddenException({
        message: 'You do not have permission to perform this action',
        error: 'FORBIDDEN',
      });
    }
    return;
  }

  const leadsMatchTeam = await isCaptainOrViceOfMatchTeam(prisma, actor.id, {
    tournamentId: match.tournamentId,
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
  });
  if (!leadsMatchTeam) {
    throw new ForbiddenException({
      message: MATCH_EDIT_OWN_TEAM_FORBIDDEN_MESSAGE,
      error: 'FORBIDDEN',
    });
  }

  if (match.state !== MatchState.Scheduled) {
    throw new ForbiddenException({
      message: MATCH_EDIT_SCHEDULED_ONLY_MESSAGE,
      error: 'FORBIDDEN',
    });
  }
}
