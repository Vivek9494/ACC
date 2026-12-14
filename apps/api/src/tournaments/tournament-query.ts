import { BallType } from '@acc/types';
import { NotFoundException } from '@nestjs/common';
import type { Prisma, Tournament } from '@prisma/client';

/** Exclude soft-deleted tournaments from user-facing list/detail/count queries. */
export const activeTournamentWhere = {
  isDeleted: false,
} as const satisfies Prisma.TournamentWhereInput;

/** Nest an active-tournament constraint on match (or other) queries. */
export const activeTournamentRelationWhere = {
  tournament: activeTournamentWhere,
} as const satisfies Prisma.MatchWhereInput;

/**
 * Guest-facing match queries — same rule as {@link TournamentsService.list} with
 * a null viewer: Tennis only; Leather is never returned to unauthenticated users.
 * Optional `provinceId` is a display filter only (not an access check).
 */
export function guestVisibleTournamentRelationWhere(
  provinceId?: string | null,
): Prisma.MatchWhereInput {
  return {
    tournament: {
      isDeleted: false,
      ballType: BallType.Tennis,
      ...(provinceId ? { provinceId } : {}),
    },
  };
}

export function withActiveTournamentWhere(
  where: Prisma.TournamentWhereInput = {},
): Prisma.TournamentWhereInput {
  return { AND: [where, activeTournamentWhere] };
}

type ActiveTournamentRow = Pick<Tournament, 'isDeleted'>;

/** Treats soft-deleted (or missing) tournaments as not found for public/detail paths. */
export function assertTournamentActive(
  tournament: ActiveTournamentRow | null,
): asserts tournament is ActiveTournamentRow & { isDeleted: false } {
  if (!tournament || tournament.isDeleted) {
    throw new NotFoundException({ message: 'Tournament not found', error: 'NOT_FOUND' });
  }
}

/**
 * Read paths for a tournament that may already be cancelled (soft-deleted).
 * Matches tournament detail: authenticated viewers may still open Matches / Points /
 * Stats / Leaderboard; guests get 404 for cancelled tournaments.
 */
export function assertTournamentViewable(
  tournament: ActiveTournamentRow | null,
  viewer?: { id: string } | null,
): asserts tournament is ActiveTournamentRow {
  if (!tournament) {
    throw new NotFoundException({ message: 'Tournament not found', error: 'NOT_FOUND' });
  }
  if (tournament.isDeleted && !viewer) {
    throw new NotFoundException({ message: 'Tournament not found', error: 'NOT_FOUND' });
  }
}
