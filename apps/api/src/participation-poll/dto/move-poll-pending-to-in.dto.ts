import type { MovePollPendingToInRequest } from '@acc/types';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsString } from 'class-validator';

export class MovePollPendingToInDto implements MovePollPendingToInRequest {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  playerIds!: string[];
}
