import type { DismissalType, RecordDeliveryRequest, WicketFlowType } from '@acc/types';
import type { RunOutExtraOption } from '@acc/api-client';

/** Save state of the last scoring write (status bar / cockpit chip). */
export type ScoringSaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving'; label: string }
  | { kind: 'failed'; label: string; message: string };

export type DeliveryBody = Omit<RecordDeliveryRequest, 'expectedVersion'>;

export type PromptOpts = { promptBowlers?: boolean };

/** Imperative handle the hook drives (gorhom sheet today; any modal with present/dismiss). */
export type SheetHandle = { present: () => void; dismiss: () => void };

export type WicketSheetHandle = SheetHandle & {
  /** Open directly on the Next batter step (after a wicket when the sheet was closed). */
  presentIncoming: () => void;
};

export type MoreOptionsAction =
  | 'END_INNINGS'
  | 'PENALTY'
  | 'CHANGE_TARGET'
  | 'CHANGE_OVERS'
  | 'SHORT_RUN';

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
