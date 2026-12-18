import { forwardRef, type ReactElement } from 'react';

import { ExtrasSheet, type ExtrasSheetHandle } from './ExtrasSheet';

export type MoreOptionsAction =
  | 'END_INNINGS'
  | 'PENALTY'
  | 'CHANGE_TARGET'
  | 'CHANGE_OVERS'
  | 'SHORT_RUN';

export type MoreOptionsModalHandle = ExtrasSheetHandle;

export interface MoreOptionsModalProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (action: MoreOptionsAction) => void;
}

/**
 * Scoring actions first, then change actions, End Inning last.
 * Full labels — 2-col grid; odd trailing option spans full width.
 */
const MORE_OPTIONS: readonly {
  label: string;
  value: MoreOptionsAction;
  variant?: 'tertiary' | 'destructive';
}[] = [
  { value: 'SHORT_RUN', label: 'Short Run' },
  { value: 'PENALTY', label: 'Penalty 5' },
  { value: 'CHANGE_TARGET', label: 'Change Target' },
  { value: 'CHANGE_OVERS', label: 'Change Overs' },
  { value: 'END_INNINGS', label: 'End Inning', variant: 'destructive' },
] as const;

/** Scorer "More" menu — innings admin actions (§12.2) via ExtrasSheet. */
export const MoreOptionsModal = forwardRef<MoreOptionsModalHandle, MoreOptionsModalProps>(
  function MoreOptionsModal({ onOpen, onCancel, onSelect }, ref): ReactElement {
    return (
      <ExtrasSheet
        ref={ref}
        title="More Options"
        options={MORE_OPTIONS}
        columns={2}
        oddLastFullWidth
        wrapLabels
        onOpen={onOpen}
        onCancel={onCancel}
        onSelect={(value) => onSelect(value as MoreOptionsAction)}
      />
    );
  },
);
