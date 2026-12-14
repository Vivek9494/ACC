import type { AssignTeamRolesRequest } from '@acc/types';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID, ValidateIf } from 'class-validator';

/** Body for PATCH team leadership roles (Captain / Vice-Captain / WK). */
export class AssignTeamRolesDto implements AssignTeamRolesRequest {
  @IsOptional()
  @ValidateIf((_obj, value) => value != null)
  @IsUUID()
  captainUserId?: string | null;

  @IsOptional()
  @ValidateIf((_obj, value) => value != null)
  @IsUUID()
  viceCaptainUserId?: string | null;

  @IsOptional()
  @ValidateIf((_obj, value) => value != null)
  @IsUUID()
  managerUserId?: string | null;

  @IsOptional()
  @IsUUID()
  wicketKeeperUserId?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true' || value === 1 || value === '1') {
      return true;
    }
    if (value === false || value === 'false' || value === 0 || value === '0') {
      return false;
    }
    return value;
  })
  @IsBoolean()
  isWicketKeeper?: boolean;
}
