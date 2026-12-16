import { forwardRef, type ReactElement } from 'react';

import { ExtrasSheet, type ExtrasSheetHandle } from './ExtrasSheet';

/** Bye run options (1 B … 6 B). */
export const BYE_VALUES: readonly number[] = [1, 2, 3, 4, 5, 6] as const;

export type ByesDialogHandle = ExtrasSheetHandle;

export interface ByesDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (runs: number) => void;
}

const BYE_OPTIONS = BYE_VALUES.map((value) => ({
  label: `${value} B`,
  value,
}));

/** Bye run picker (§12.1) — ExtrasSheet. */
export const ByesDialog = forwardRef<ByesDialogHandle, ByesDialogProps>(
  function ByesDialog({ onOpen, onCancel, onSelect }, ref): ReactElement {
    return (
      <ExtrasSheet
        ref={ref}
        title="Byes"
        options={BYE_OPTIONS}
        onOpen={onOpen}
        onCancel={onCancel}
        onSelect={(value) => onSelect(Number(value))}
      />
    );
  },
);
