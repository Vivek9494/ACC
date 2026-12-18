import type { UndoDeliveryRequest } from '@acc/types';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UndoDeliveryDto implements UndoDeliveryRequest {
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  /**
   * When set, must still be the last live delivery (else 409) and belong to this
   * innings (else 404). Omit for legacy clients — undoes last ball with version check.
   */
  @IsOptional()
  @IsString()
  deliveryId?: string;
}
