import { STANDARD_MATCH_PENALTY_RUNS } from '@acc/types';
import { forwardRef, useMemo, type ReactElement } from 'react';

import { ExtrasSheet, type ExtrasSheetHandle } from './ExtrasSheet';

export interface PenaltyTeamOption {
  teamId: string;
  label: string;
}

export type PenaltyRunsDialogHandle = ExtrasSheetHandle;

export interface PenaltyRunsDialogProps {
  teamOptions: readonly PenaltyTeamOption[];
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (teamId: string) => void;
}

/** Standard 5-run penalty picker — More Options → Penalty (§12.1). */
export const PenaltyRunsDialog = forwardRef<PenaltyRunsDialogHandle, PenaltyRunsDialogProps>(
  function PenaltyRunsDialog({ teamOptions, onOpen, onCancel, onConfirm }, ref): ReactElement {
    const options = useMemo(
      () =>
        teamOptions.map((team) => ({
          label: team.label,
          value: team.teamId,
        })),
      [teamOptions],
    );

    return (
      <ExtrasSheet
        ref={ref}
        title="Penalty Runs"
        subtitle={`Award ${STANDARD_MATCH_PENALTY_RUNS} Penalty runs to?`}
        options={options}
        columns={1}
        selectionMode="confirm"
        confirmLabel="Confirm Award"
        onOpen={onOpen}
        onCancel={onCancel}
        onSelect={(value) => onConfirm(String(value))}
      />
    );
  },
);
