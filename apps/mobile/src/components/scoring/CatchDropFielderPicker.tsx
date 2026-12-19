import {
  CatchDropFielderModal,
  CatchDropFielderSheet,
  type CatchDropFielderPickerHandle,
  type CatchDropFielderPickerProps,
  type CatchDropSlots,
} from '@acc/scoring-ui';
import { forwardRef, type ReactElement } from 'react';

import { AddExternalBowlerDialog } from './AddExternalBowlerDialog';
import { PlayerSelectRow } from './PlayerSelectRow';

export type { CatchDropFielderPickerHandle, CatchDropFielderPickerProps } from '@acc/scoring-ui';

const SLOTS: CatchDropSlots = { PlayerRow: PlayerSelectRow, AddFielderDialog: AddExternalBowlerDialog };

/** Mobile dropped-catch fielder sheet. */
export const CatchDropFielderPicker = forwardRef<CatchDropFielderPickerHandle, CatchDropFielderPickerProps>(
  function CatchDropFielderPicker(props, ref): ReactElement {
    return <CatchDropFielderSheet ref={ref} {...props} slots={SLOTS} />;
  },
);

/** Cockpit dropped-catch fielder modal. */
export const CockpitCatchDropFielderPicker = forwardRef<
  CatchDropFielderPickerHandle,
  CatchDropFielderPickerProps
>(function CockpitCatchDropFielderPicker(props, ref): ReactElement {
  return <CatchDropFielderModal ref={ref} {...props} slots={SLOTS} />;
});
