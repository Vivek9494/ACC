import { forwardRef, type ReactElement } from 'react';

import { ExtrasSheet, type ExtrasSheetHandle } from './ExtrasSheet';

/** Bonus adjustment values (+1…+6, -1…-6). */
export const BONUS_RUN_VALUES: readonly number[] = [
  1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6,
] as const;

export type BonusRunsDialogHandle = ExtrasSheetHandle;

export interface BonusRunsDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (runs: number) => void;
}

function formatBonusLabel(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

const BONUS_OPTIONS = BONUS_RUN_VALUES.map((value) => ({
  label: formatBonusLabel(value),
  value,
}));

/** Team-only bonus/penalty adjustment picker (§12.1) — ExtrasSheet. */
export const BonusRunsDialog = forwardRef<BonusRunsDialogHandle, BonusRunsDialogProps>(
  function BonusRunsDialog({ onOpen, onCancel, onSelect }, ref): ReactElement {
    return (
      <ExtrasSheet
        ref={ref}
        title="Bonus Runs"
        options={BONUS_OPTIONS}
        onOpen={onOpen}
        onCancel={onCancel}
        onSelect={(value) => onSelect(Number(value))}
      />
    );
  },
);
