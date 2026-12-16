import { forwardRef, type ReactElement } from 'react';

import { ExtrasSheet, type ExtrasSheetHandle } from './ExtrasSheet';

/**
 * Runs physically completed in addition to the 1-run wide penalty.
 * Flat list — ExtrasSheet lays out as a 3×2 equal-flex grid.
 */
export const WIDE_BALL_RAN_VALUES: readonly number[] = [0, 1, 2, 3, 4, 6] as const;

export type WideBallDialogHandle = ExtrasSheetHandle;

export interface WideBallDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  /** @param ranPortion Runs completed beyond the automatic 1-run wide penalty (0 = plain Wd). */
  onSelect: (ranPortion: number) => void;
}

function formatWideLabel(ranPortion: number): string {
  return ranPortion === 0 ? 'Wd' : `Wd + ${ranPortion}`;
}

const WIDE_OPTIONS = WIDE_BALL_RAN_VALUES.map((ranPortion) => ({
  label: formatWideLabel(ranPortion),
  value: ranPortion,
}));

/** Wide delivery picker — ExtrasSheet (§12.1). */
export const WideBallDialog = forwardRef<WideBallDialogHandle, WideBallDialogProps>(
  function WideBallDialog({ onOpen, onCancel, onSelect }, ref): ReactElement {
    return (
      <ExtrasSheet
        ref={ref}
        title="Wide Ball"
        options={WIDE_OPTIONS}
        onOpen={onOpen}
        onCancel={onCancel}
        onSelect={(value) => onSelect(Number(value))}
      />
    );
  },
);
