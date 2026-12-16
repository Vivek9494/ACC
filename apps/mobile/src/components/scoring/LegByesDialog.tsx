import { forwardRef, type ReactElement } from 'react';

import { ExtrasSheet, type ExtrasSheetHandle } from './ExtrasSheet';

/** Leg-bye run options (1 LB … 6 LB). */
export const LEG_BYE_VALUES: readonly number[] = [1, 2, 3, 4, 5, 6] as const;

export type LegByesDialogHandle = ExtrasSheetHandle;

export interface LegByesDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (runs: number) => void;
}

const LEG_BYE_OPTIONS = LEG_BYE_VALUES.map((value) => ({
  label: `${value} LB`,
  value,
}));

/** Leg-bye run picker (§12.1) — ExtrasSheet. */
export const LegByesDialog = forwardRef<LegByesDialogHandle, LegByesDialogProps>(
  function LegByesDialog({ onOpen, onCancel, onSelect }, ref): ReactElement {
    return (
      <ExtrasSheet
        ref={ref}
        title="Leg Byes"
        options={LEG_BYE_OPTIONS}
        onOpen={onOpen}
        onCancel={onCancel}
        onSelect={(value) => onSelect(Number(value))}
      />
    );
  },
);
