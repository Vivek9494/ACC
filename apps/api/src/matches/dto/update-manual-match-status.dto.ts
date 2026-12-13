import {
  MatchState,
  type UpdateManualMatchStatusRequest,
} from '@acc/types';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

const MANUAL_TARGETS = [
  MatchState.Delayed,
  MatchState.Scheduled,
  MatchState.RainInterrupted,
  MatchState.Live,
  MatchState.Cancelled,
] as const;

export class UpdateManualMatchStatusDto implements UpdateManualMatchStatusRequest {
  @IsIn([...MANUAL_TARGETS])
  status!: (typeof MANUAL_TARGETS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}
