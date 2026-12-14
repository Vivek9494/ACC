import {
  isTournamentEnded,
  TOURNAMENT_ENDED_SCHEDULE_MESSAGE,
} from '@acc/types';
import { ConflictException } from '@nestjs/common';

/**
 * Blocks creating / generating new fixtures after the tournament end date.
 * Editing existing matches stays allowed — callers must not use this on update paths.
 */
export function assertTournamentAllowsNewMatches(tournament: {
  endAt: Date | string;
  timezone: string | null;
}): void {
  const endAt =
    typeof tournament.endAt === 'string' ? tournament.endAt : tournament.endAt.toISOString();
  if (isTournamentEnded({ endAt, timezone: tournament.timezone })) {
    throw new ConflictException({
      message: TOURNAMENT_ENDED_SCHEDULE_MESSAGE,
      error: 'TOURNAMENT_ENDED',
    });
  }
}
