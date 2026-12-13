import {
  supportsKnockoutStage,
  KNOCKOUT_TEAM_COUNT_MESSAGES,
  validateKnockoutTeamCount,
  validateKnockoutTeamCountOnCreate,
  type TournamentType,
} from '@acc/types';
import { BadRequestException } from '@nestjs/common';

/** Tennis create — knockout size may be set before groups exist (floor = 2). */
export function assertKnockoutTeamCountOnCreate(
  type: TournamentType,
  numberOfTeams: number,
  knockoutTeamCount: number | null | undefined,
): void {
  if (knockoutTeamCount == null) {
    return;
  }

  if (!supportsKnockoutStage(type)) {
    throw new BadRequestException({
      message: KNOCKOUT_TEAM_COUNT_MESSAGES.notSupported,
      error: 'KNOCKOUT_TEAM_COUNT_NOT_SUPPORTED',
      fields: { knockoutTeamCount: KNOCKOUT_TEAM_COUNT_MESSAGES.notSupported },
    });
  }

  const validationError = validateKnockoutTeamCountOnCreate(
    knockoutTeamCount,
    numberOfTeams,
  );
  if (validationError) {
    throw new BadRequestException({
      message: validationError,
      error: 'KNOCKOUT_TEAM_COUNT_INVALID',
      fields: { knockoutTeamCount: validationError },
    });
  }
}

export async function assertKnockoutTeamCountOnUpdate(
  type: TournamentType,
  groupCount: number,
  numberOfTeams: number,
  existingKnockoutTeamCount: number | null,
  nextKnockoutTeamCount: number | null | undefined,
  hasKnockoutBracket: boolean,
): Promise<void> {
  if (nextKnockoutTeamCount === undefined) {
    return;
  }

  if (!supportsKnockoutStage(type)) {
    if (nextKnockoutTeamCount != null) {
      throw new BadRequestException({
        message: KNOCKOUT_TEAM_COUNT_MESSAGES.notSupported,
        error: 'KNOCKOUT_TEAM_COUNT_NOT_SUPPORTED',
        fields: { knockoutTeamCount: KNOCKOUT_TEAM_COUNT_MESSAGES.notSupported },
      });
    }
    return;
  }

  if (hasKnockoutBracket) {
    if (nextKnockoutTeamCount !== existingKnockoutTeamCount) {
      throw new BadRequestException({
        message: KNOCKOUT_TEAM_COUNT_MESSAGES.locked,
        error: 'KNOCKOUT_TEAM_COUNT_LOCKED',
        fields: { knockoutTeamCount: KNOCKOUT_TEAM_COUNT_MESSAGES.locked },
      });
    }
    return;
  }

  if (nextKnockoutTeamCount == null) {
    return;
  }

  // Groups may not exist yet — same create floor until the first group is added.
  const validationError =
    groupCount > 0
      ? validateKnockoutTeamCount(nextKnockoutTeamCount, {
          groupCount,
          totalTeams: numberOfTeams,
        })
      : validateKnockoutTeamCountOnCreate(nextKnockoutTeamCount, numberOfTeams);
  if (validationError) {
    throw new BadRequestException({
      message: validationError,
      error: 'KNOCKOUT_TEAM_COUNT_INVALID',
      fields: { knockoutTeamCount: validationError },
    });
  }
}
