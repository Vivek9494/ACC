import type { UpdateTournamentRequest } from '@acc/types';
import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsEmpty,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { CreateTournamentDto } from './create-tournament.dto';

/**
 * Mid-tournament edits (§6.4).
 * Extends PartialType(Create) so create/update cannot drift on field names
 * (`year`, `ballType`, `citySelection`, `knockoutTeamCount`, …). Every create
 * field becomes optional; create-only / forbidden props are omitted and redeclared.
 *
 * Whitelist note: `forbidNonWhitelisted` rejects undeclared keys. `year` comes
 * from CreateTournamentDto via PartialType — it must stay decorated there.
 */
export class UpdateTournamentDto
  extends PartialType(
    OmitType(CreateTournamentDto, [
      'cloneFromTournamentId',
      'copyRoleAssignments',
      'oversPerInnings',
      'powerplayOvers',
      'posterUrl',
    ] as const),
  )
  implements UpdateTournamentRequest
{
  /**
   * Storage key or URL — create uses @IsUrl; update must accept storage keys
   * returned by the poster upload complete endpoint.
   */
  @IsOptional()
  @ValidateIf((_, value: unknown) => value != null)
  @IsString()
  @MinLength(1)
  posterUrl?: string | null;

  /** Allowed on edit; rejected on create (set at match setup). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  oversPerInnings?: number;

  @IsEmpty({ message: 'Powerplay Overs was removed per spec §6.1 and is not accepted' })
  powerplayOvers?: never;
}
