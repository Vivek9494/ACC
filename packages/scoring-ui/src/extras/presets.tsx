import { STANDARD_MATCH_PENALTY_RUNS } from '@acc/types';
import { forwardRef, useMemo, type ReactElement } from 'react';

import {
  ExtrasModal,
  ExtrasSheet,
  type ExtrasLayout,
  type ExtrasSheetHandle,
} from './ExtrasDialog';

export type MoreOptionsAction =
  | 'END_INNINGS'
  | 'PENALTY'
  | 'CHANGE_TARGET'
  | 'CHANGE_OVERS'
  | 'SHORT_RUN';

export type MoreOptionsHandle = ExtrasSheetHandle;

export interface MoreOptionsProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (action: MoreOptionsAction) => void;
}

/**
 * Scoring actions first, then change actions, End Inning last.
 * Full labels — 2-col grid; odd trailing option spans full width.
 */
export const MORE_OPTIONS_LAYOUT: ExtrasLayout<MoreOptionsAction> = {
  title: 'More Options',
  options: [
    { value: 'SHORT_RUN', label: 'Short Run' },
    { value: 'PENALTY', label: 'Penalty 5' },
    { value: 'CHANGE_TARGET', label: 'Change Target' },
    { value: 'CHANGE_OVERS', label: 'Change Overs' },
    { value: 'END_INNINGS', label: 'End Inning', variant: 'destructive' },
  ],
  columns: 2,
  oddLastFullWidth: true,
  wrapLabels: true,
};

const MORE_ACTIONS: readonly string[] = MORE_OPTIONS_LAYOUT.options.map((option) => option.value);

function isMoreAction(value: string | number): value is MoreOptionsAction {
  return typeof value === 'string' && MORE_ACTIONS.includes(value);
}

function moreProps({ onOpen, onCancel, onSelect }: MoreOptionsProps) {
  return {
    ...MORE_OPTIONS_LAYOUT,
    onOpen,
    onCancel,
    onSelect: (value: string | number) => {
      if (isMoreAction(value)) onSelect(value);
    },
  };
}

/** Scorer "More" menu — innings admin actions (§12.2). */
export const MoreOptionsSheet = forwardRef<MoreOptionsHandle, MoreOptionsProps>(
  function MoreOptionsSheet(props, ref): ReactElement {
    return <ExtrasSheet ref={ref} {...moreProps(props)} />;
  },
);

export const MoreOptionsModal = forwardRef<MoreOptionsHandle, MoreOptionsProps>(
  function MoreOptionsModal(props, ref): ReactElement {
    return <ExtrasModal ref={ref} {...moreProps(props)} />;
  },
);

/** Bonus adjustment values (+1…+6, -1…-6). */
export const BONUS_RUN_VALUES: readonly number[] = [
  1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6,
] as const;

export type BonusRunsHandle = ExtrasSheetHandle;

export interface BonusRunsProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (runs: number) => void;
}

export const BONUS_RUNS_LAYOUT: ExtrasLayout<number> = {
  title: 'Bonus Runs',
  options: BONUS_RUN_VALUES.map((value) => ({
    label: value > 0 ? `+${value}` : String(value),
    value,
  })),
};

function bonusProps({ onOpen, onCancel, onSelect }: BonusRunsProps) {
  return {
    ...BONUS_RUNS_LAYOUT,
    onOpen,
    onCancel,
    onSelect: (value: string | number) => onSelect(Number(value)),
  };
}

/** Team-only bonus/penalty adjustment picker (§12.1). */
export const BonusRunsSheet = forwardRef<BonusRunsHandle, BonusRunsProps>(
  function BonusRunsSheet(props, ref): ReactElement {
    return <ExtrasSheet ref={ref} {...bonusProps(props)} />;
  },
);

export const BonusRunsModal = forwardRef<BonusRunsHandle, BonusRunsProps>(
  function BonusRunsModal(props, ref): ReactElement {
    return <ExtrasModal ref={ref} {...bonusProps(props)} />;
  },
);

export interface PenaltyTeamOption {
  teamId: string;
  label: string;
}

export type PenaltyRunsHandle = ExtrasSheetHandle;

export interface PenaltyRunsProps {
  teamOptions: readonly PenaltyTeamOption[];
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (teamId: string) => void;
}

export function penaltyRunsLayout(teamOptions: readonly PenaltyTeamOption[]): ExtrasLayout<string> {
  return {
    title: 'Penalty Runs',
    subtitle: `Award ${STANDARD_MATCH_PENALTY_RUNS} Penalty runs to?`,
    options: teamOptions.map((team) => ({ label: team.label, value: team.teamId })),
    columns: 1,
    selectionMode: 'confirm',
    confirmLabel: 'Confirm Award',
  };
}

function usePenaltyProps({ teamOptions, onOpen, onCancel, onConfirm }: PenaltyRunsProps) {
  const layout = useMemo(() => penaltyRunsLayout(teamOptions), [teamOptions]);
  return {
    ...layout,
    onOpen,
    onCancel,
    onSelect: (value: string | number) => onConfirm(String(value)),
  };
}

/** Standard 5-run penalty picker — More Options → Penalty (§12.1). */
export const PenaltyRunsSheet = forwardRef<PenaltyRunsHandle, PenaltyRunsProps>(
  function PenaltyRunsSheet(props, ref): ReactElement {
    return <ExtrasSheet ref={ref} {...usePenaltyProps(props)} />;
  },
);

export const PenaltyRunsModal = forwardRef<PenaltyRunsHandle, PenaltyRunsProps>(
  function PenaltyRunsModal(props, ref): ReactElement {
    return <ExtrasModal ref={ref} {...usePenaltyProps(props)} />;
  },
);
