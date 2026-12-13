import {
  canViewTournament,
  isProvinceExempt,
  type AuthUser,
} from '@acc/types';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { activeTeamMembershipWhere } from '../teams/team-membership-query';

/**
 * Tournament participation for province read scoping.
 * Participant = invite, team roster (any role), organizer RoleAssignment, or match scorer.
 */
@Injectable()
export class TournamentParticipationService {
  constructor(private readonly prisma: PrismaService) {}

  async isParticipant(userId: string, tournamentId: string): Promise<boolean> {
    const ids = await this.participantTournamentIds(userId, [tournamentId]);
    return ids.has(tournamentId);
  }

  /**
   * Authenticated non-admins who fail province/participant policy get 404
   * (do not confirm the tournament id exists). Guests and ADMIN pass.
   */
  async assertCanViewOrNotFound(
    viewer: AuthUser | null | undefined,
    tournament: { id: string; provinceId: string | null },
  ): Promise<void> {
    if (!viewer || isProvinceExempt(viewer)) {
      return;
    }
    const isParticipant = await this.isParticipant(viewer.id, tournament.id);
    if (
      !canViewTournament({
        viewer,
        tournament: { provinceId: tournament.provinceId },
        isParticipant,
      })
    ) {
      throw new NotFoundException({ message: 'Tournament not found', error: 'NOT_FOUND' });
    }
  }

  /**
   * Returns the set of tournament ids the user participates in.
   * When `amongTournamentIds` is set, only those ids are considered.
   */
  async participantTournamentIds(
    userId: string,
    amongTournamentIds?: readonly string[],
  ): Promise<Set<string>> {
    const among =
      amongTournamentIds && amongTournamentIds.length > 0
        ? [...new Set(amongTournamentIds)]
        : null;

    const tournamentFilter: Prisma.StringFilter | string | undefined = among
      ? { in: among }
      : undefined;

    const [invites, memberships, assignments, scorers] = await Promise.all([
      this.prisma.tournamentLeatherInvite.findMany({
        where: {
          userId,
          ...(tournamentFilter ? { tournamentId: tournamentFilter } : {}),
        },
        select: { tournamentId: true },
      }),
      this.prisma.teamMembership.findMany({
        where: {
          userId,
          ...activeTeamMembershipWhere,
          ...(tournamentFilter ? { tournamentId: tournamentFilter } : {}),
        },
        select: { tournamentId: true },
      }),
      this.prisma.roleAssignment.findMany({
        where: {
          userId,
          tournamentId: tournamentFilter ? tournamentFilter : { not: null },
        },
        select: { tournamentId: true },
      }),
      this.prisma.matchScorerGrant.findMany({
        where: {
          userId,
          revokedAt: null,
          match: {
            isDeleted: false,
            ...(among ? { tournamentId: { in: among } } : {}),
          },
        },
        select: { match: { select: { tournamentId: true } } },
      }),
    ]);

    const ids = new Set<string>();
    for (const row of invites) {
      ids.add(row.tournamentId);
    }
    for (const row of memberships) {
      ids.add(row.tournamentId);
    }
    for (const row of assignments) {
      if (row.tournamentId) {
        ids.add(row.tournamentId);
      }
    }
    for (const row of scorers) {
      ids.add(row.match.tournamentId);
    }
    return ids;
  }

  /** Prisma OR clause: own province OR participated tournaments (for non-admins). */
  async visibleTournamentWhere(
    userId: string,
    provinceId: string | null,
  ): Promise<Prisma.TournamentWhereInput> {
    const participantIds = [...(await this.participantTournamentIds(userId))];
    const or: Prisma.TournamentWhereInput[] = [];
    if (provinceId) {
      or.push({ provinceId });
    }
    // NULL-province rows: participants only (not by province match).
    if (participantIds.length > 0) {
      or.push({ id: { in: participantIds } });
    }
    if (or.length === 0) {
      // No province and no participation → match nothing.
      return { id: { in: [] } };
    }
    return { OR: or };
  }
}
