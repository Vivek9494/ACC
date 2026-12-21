import {
  WicketDismissalSheet as SharedWicketDismissalSheet,
  type WicketDismissalHandle,
  type WicketDismissalProps,
  type WicketDismissalSlots,
} from '@acc/scoring-ui';
import { forwardRef, type ReactElement } from 'react';

import { AddExternalBatsmanDialog } from './AddExternalBatsmanDialog';
import { AddExternalBowlerDialog } from './AddExternalBowlerDialog';
import { PlayerSelectRow } from './PlayerSelectRow';

export {
  BOWLER_CREDITED_STRIKER_OUT_FLOWS,
  isBowlerCreditedStrikerOutFlow,
  WICKET_FLOW_TYPE_LABELS,
  WICKET_TYPE_GRID,
  WicketFlowType,
  type RunOutExtraOption,
  type WicketConfirmOutcome,
  type WicketDismissalResult,
} from '@acc/scoring-ui';

export type WicketDismissalSheetHandle = WicketDismissalHandle;
export type WicketDismissalSheetProps = WicketDismissalProps;

const SLOTS: WicketDismissalSlots = {
  PlayerRow: PlayerSelectRow,
  AddFielderDialog: AddExternalBowlerDialog,
  AddBatterDialog: AddExternalBatsmanDialog,
};

/** Mobile wicket bottom sheet (§12.1). */
export const WicketDismissalSheet = forwardRef<WicketDismissalHandle, WicketDismissalProps>(
  function WicketDismissalSheet(props, ref): ReactElement {
    return <SharedWicketDismissalSheet ref={ref} {...props} slots={SLOTS} />;
  },
);
