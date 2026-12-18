import type { DismissalType, RecordDeliveryRequest, WicketFlowType } from '@acc/types';
import type { RunOutExtraOption } from '@acc/api-client';

/** Save state of the last scoring write (status bar / cockpit chip). */
export type ScoringSaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving'; label: string }
  | { kind: 'failed'; label: string; message: string };

export type DeliveryBody = Omit<RecordDeliveryRequest, 'expectedVersion'>;

export type PromptOpts = { promptBowlers?: boolean };

export interface WicketDismissalResult {
  flowType: WicketFlowType;
  dismissalType: DismissalType;
  dismissedId: string;
  fielderId: string | null;
  fielder2Id?: string | null;
  runsBat: number;
  /** Run-out only — batters crossed when the wicket fell (Law 18.12). Always false for catch. */
  batsmenCrossed: boolean;
  isRetiredHurt: boolean;
  /** Stumped only — stumping occurred off a wide delivery. */
  stumpedOffWide?: boolean;
  /** Run-out only — extra delivery type; NONE = legal ball with runs off bat. */
  runOutExtraType?: RunOutExtraOption;
}

export type WicketConfirmOutcome = 'need-incoming' | 'done';
