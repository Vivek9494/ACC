import { useState } from 'react';
import type { ViewStyle } from 'react-native';
import { Pressable, View } from 'react-native';

import type { NoBallDeliverySelection as NoBallSelection } from '@acc/api-client';
type NoBallBranch = NoBallSelection['branch'];
import { Text } from '@acc/ui';
import { CockpitPanel } from './CockpitPanel';

/** Ran portions beyond the automatic 1-run wide penalty (same as WideBallDialog). */
const WIDE_RAN: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4, 6],
] as const;

/** Off-the-bat runs on a no-ball (same as NoBallDialog OFF_BAT). */
const NO_BALL_OFF_BAT: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4, 6],
] as const;

/** Bye / leg-bye runs on a no-ball (same as NoBallDialog `NO_BALL_EXTRA_VALUES`). */
const NO_BALL_EXTRA_RUNS: readonly (readonly number[])[] = [
  [1, 2, 3],
  [4, 6],
] as const;

const BYE_VALUES: readonly (readonly number[])[] = [
  [1, 2, 3],
  [4, 5, 6],
] as const;

const LEG_BYE_VALUES: readonly (readonly number[])[] = [
  [1, 2, 3],
  [4, 5, 6],
] as const;

const RUNS_OFF_BAT: readonly (readonly { runs: number; boundary: boolean }[])[] = [
  [
    { runs: 0, boundary: false },
    { runs: 1, boundary: false },
    { runs: 2, boundary: false },
  ],
  [
    { runs: 3, boundary: false },
    { runs: 4, boundary: true },
    { runs: 6, boundary: true },
  ],
] as const;

const NO_BALL_SOURCE_OPTIONS: readonly { value: NoBallBranch; label: string }[] = [
  { value: 'OFF_BAT', label: 'Bat' },
  { value: 'BYE', label: 'Byes' },
  { value: 'LEG_BYE', label: 'LB' },
] as const;

export interface ScoringInputPanelProps {
  disabled: boolean;
  /** Short window: tighter gaps between clusters (keys stay 28px). */
  compact?: boolean;
  /** Saving — ignore presses, keep full opacity. */
  busy?: boolean;
  onRuns: (runs: number, isBoundary: boolean) => void;
  /** Wide — same event as WideBallDialog (`extraRuns: 1 + ranPortion`). */
  onWide: (ranPortion: number) => void;
  /** No-ball — same branches as NoBallDialog (off bat / byes / leg-byes). */
  onNoBall: (selection: NoBallSelection) => void;
  /** Bye — same as ByesDialog. */
  onBye: (extraRuns: number) => void;
  /** Leg bye — same as LegByesDialog. */
  onLegBye: (extraRuns: number) => void;
  onWicket: () => void;
  /** Opens CatchDropFielderPicker. */
  onOpenCatchDrop: () => void;
  /** Opens BonusRunsDialog (±1…±6). */
  onOpenBonus: () => void;
  /** Opens MoreOptionsModal (End Inning, Change Target/Overs, …). */
  onOpenMore: () => void;
  /** Opens PenaltyRunsDialog (fixed 5-run penalty + team). Distinct from Bonus ±. */
  onPenalty: () => void;
  /** Changes after every saved ball or undo (scorecard version): the nb toggle goes back to Bat. */
  resetKey?: number;
}

const CLUSTER_GRID: ViewStyle = {
  display: 'grid' as unknown as ViewStyle['display'],
  gridTemplateColumns: 'repeat(3, minmax(44px, 1fr))',
  gap: 3,
} as ViewStyle;

const OUT_GRID: ViewStyle = {
  display: 'grid' as unknown as ViewStyle['display'],
  gridTemplateColumns: 'minmax(72px, 1.4fr) minmax(56px, 1fr) minmax(52px, 1fr)',
  gap: 3,
} as ViewStyle;

function KeyCap({
  label,
  onPress,
  disabled,
  busy,
  className,
  textClassName,
}: {
  label: string;
  onPress?: () => void;
  disabled: boolean;
  busy: boolean;
  className: string;
  textClassName: string;
}): React.ReactElement {
  const notReady = (disabled && !busy) || !onPress;
  return (
    <Pressable
      disabled={disabled || busy || !onPress}
      onPress={onPress}
      className={`h-7 min-w-0 items-center justify-center rounded px-0.5 ${className} ${
        notReady ? 'opacity-40' : 'active:opacity-80'
      }`}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text className={`font-sans-bold text-caption ${textClassName}`} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Cluster({
  label,
  children,
  headerTrailing,
}: {
  label: string;
  children: React.ReactNode;
  headerTrailing?: React.ReactNode;
}): React.ReactElement {
  return (
    <View className="gap-0.5">
      <View className="flex-row items-center justify-between gap-1">
        <Text className="font-sans text-[8px] uppercase tracking-wider text-on-surface-variant">
          {label}
        </Text>
        {headerTrailing}
      </View>
      <View style={CLUSTER_GRID}>{children}</View>
    </View>
  );
}

function formatWideLabel(ranPortion: number): string {
  return ranPortion === 0 ? 'wd' : `wd+${ranPortion}`;
}

function formatNbOffBatLabel(runsBat: number): string {
  return runsBat === 0 ? 'nb' : `nb+${runsBat}`;
}

function formatNbByeLabel(runs: number): string {
  return `${runs}B nb`;
}

function formatNbLegByeLabel(runs: number): string {
  return `${runs}LB nb`;
}

function noBallSelection(branch: NoBallBranch, runs: number): NoBallSelection {
  switch (branch) {
    case 'OFF_BAT':
      return { branch: 'OFF_BAT', runsBat: runs };
    case 'BYE':
      return { branch: 'BYE', byeRuns: runs };
    case 'LEG_BYE':
      return { branch: 'LEG_BYE', legByeRuns: runs };
  }
}

export function ScoringInputPanel({
  disabled,
  compact = false,
  busy = false,
  onRuns,
  onWide,
  onNoBall,
  onBye,
  onLegBye,
  onWicket,
  onOpenCatchDrop,
  onOpenBonus,
  onOpenMore,
  onPenalty,
  resetKey,
}: ScoringInputPanelProps): React.ReactElement {
  const [sourceState, setSourceState] = useState<{ key?: number; value: NoBallBranch }>({
    key: resetKey,
    value: 'OFF_BAT',
  });
  const noBallSource = sourceState.key === resetKey ? sourceState.value : 'OFF_BAT';
  const setNoBallSource = (value: NoBallBranch): void => setSourceState({ key: resetKey, value });

  const noBallValues = noBallSource === 'OFF_BAT' ? NO_BALL_OFF_BAT : NO_BALL_EXTRA_RUNS;
  const noBallLabel =
    noBallSource === 'OFF_BAT'
      ? formatNbOffBatLabel
      : noBallSource === 'BYE'
        ? formatNbByeLabel
        : formatNbLegByeLabel;

  return (
    <CockpitPanel title="Scoring" live bodyNoPad fitContent>
      <View
        className={`flex-row flex-wrap items-end gap-x-2.5 px-1.5 ${compact ? 'gap-y-1 py-1' : 'gap-y-2 py-1.5'}`}
      >
        <Cluster label="Runs off the bat">
          {RUNS_OFF_BAT.flat().map(({ runs, boundary }) => (
            <KeyCap
              key={runs}
              label={String(runs)}
              disabled={disabled}
              busy={busy}
              onPress={() => onRuns(runs, boundary)}
              className={runs === 6 ? 'bg-gold' : 'bg-secondary'}
              textClassName={runs === 6 ? 'text-text' : 'text-text-inverse'}
            />
          ))}
        </Cluster>

        <Cluster label="Wide">
          {WIDE_RAN.flat().map((ranPortion) => (
            <KeyCap
              key={ranPortion}
              label={formatWideLabel(ranPortion)}
              disabled={disabled}
              busy={busy}
              onPress={() => onWide(ranPortion)}
              className="bg-secondary-700"
              textClassName="text-text-inverse"
            />
          ))}
        </Cluster>

        <Cluster
          label="No ball"
          headerTrailing={
            <View className="flex-row overflow-hidden rounded border border-outline-variant">
              {NO_BALL_SOURCE_OPTIONS.map((option) => {
                const active = noBallSource === option.value;
                return (
                  <Pressable
                    key={option.value}
                    disabled={disabled || busy}
                    onPress={() => setNoBallSource(option.value)}
                    className={`px-1 py-0.5 ${active ? 'bg-secondary-800' : 'bg-surface-container-low'}`}
                    accessibilityRole="button"
                    aria-pressed={active}
                    accessibilityLabel={`No-ball source ${option.label}`}
                  >
                    <Text
                      className={`font-sans-bold text-[8px] uppercase ${
                        active ? 'text-text-inverse' : 'text-on-surface-variant'
                      }`}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          }
        >
          {noBallValues.flat().map((runs) => (
            <KeyCap
              key={`${noBallSource}-${runs}`}
              label={noBallLabel(runs)}
              disabled={disabled}
              busy={busy}
              onPress={() => onNoBall(noBallSelection(noBallSource, runs))}
              className="bg-secondary-800"
              textClassName="text-text-inverse"
            />
          ))}
        </Cluster>

        <Cluster label="Bye">
          {BYE_VALUES.flat().map((runs) => (
            <KeyCap
              key={runs}
              label={`${runs} B`}
              disabled={disabled}
              busy={busy}
              onPress={() => onBye(runs)}
              className="bg-secondary-600"
              textClassName="text-text-inverse"
            />
          ))}
        </Cluster>

        <Cluster label="Leg bye">
          {LEG_BYE_VALUES.flat().map((runs) => (
            <KeyCap
              key={runs}
              label={`${runs} LB`}
              disabled={disabled}
              busy={busy}
              onPress={() => onLegBye(runs)}
              className="bg-stone-600"
              textClassName="text-text-inverse"
            />
          ))}
        </Cluster>

        <View className="gap-0.5">
          <Text className="font-sans text-[8px] uppercase tracking-wider text-on-surface-variant">
            Out & extras
          </Text>
          <View style={OUT_GRID}>
            <KeyCap
              label="WICKET"
              disabled={disabled}
              busy={busy}
              onPress={onWicket}
              className="bg-secondary-900"
              textClassName="text-text-inverse"
            />
            <KeyCap
              label="Catch/Drop"
              disabled={disabled}
              busy={busy}
              onPress={onOpenCatchDrop}
              className="bg-stone-500"
              textClassName="text-text-inverse"
            />
            <KeyCap
              label="Bonus ±"
              disabled={disabled}
              busy={busy}
              onPress={onOpenBonus}
              className="bg-stone-500"
              textClassName="text-text-inverse"
            />
            <KeyCap
              label="Pen 5"
              disabled={disabled}
              busy={busy}
              onPress={onPenalty}
              className="bg-primary-700"
              textClassName="text-text-inverse"
            />
            <KeyCap
              label="More ▾"
              disabled={disabled}
              busy={busy}
              onPress={onOpenMore}
              className="border border-outline-variant bg-surface-container-low"
              textClassName="text-on-surface"
            />
          </View>
        </View>
      </View>
    </CockpitPanel>
  );
}
