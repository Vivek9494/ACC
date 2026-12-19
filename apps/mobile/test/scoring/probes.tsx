/**
 * Stand-ins for the child components score.tsx renders. Each probe records the
 * latest props it received and, for sheets, implements present()/dismiss() the
 * way the real gorhom sheets do (present → onOpen). Tests drive score.tsx by
 * calling the callbacks a real dialog would call, and read what the screen
 * passed down to assert on-screen state.
 */
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  type ComponentProps,
  type ForwardRefExoticComponent,
  type PropsWithoutRef,
  type RefAttributes,
} from 'react';

import type { BonusRunsDialog } from '../../src/components/scoring/BonusRunsDialog';
import type { ByesDialog } from '../../src/components/scoring/ByesDialog';
import type { CatchDropFielderPicker } from '../../src/components/scoring/CatchDropFielderPicker';
import type { LegByesDialog } from '../../src/components/scoring/LegByesDialog';
import type { LiveScoringHeader } from '../../src/components/scoring/LiveScoringHeader';
import type { LiveScoringKeypad } from '../../src/components/scoring/LiveScoringKeypad';
import type { LiveScoringPlayerCards } from '../../src/components/scoring/LiveScoringPlayerCards';
import type { MoreOptionsModal } from '../../src/components/scoring/MoreOptionsModal';
import type { NoBallDialog } from '../../src/components/scoring/NoBallDialog';
import type { PenaltyRunsDialog } from '../../src/components/scoring/PenaltyRunsDialog';
import type {
  ChangeOversDialog,
  ChangeTargetBlockedDialog,
  ChangeTargetDialog,
  EndInningsConfirmDialog,
  ScoringNotAllowedDialog,
} from '../../src/components/scoring/ScoringAdminDialogs';
import type { ScorerRevokedDialog } from '../../src/components/scoring/ScorerRevokedDialog';
import type { ScoringSaveStatusBar } from '../../src/components/scoring/ScoringSaveStatusBar';
import type { ShortRunDialog } from '../../src/components/scoring/ShortRunDialog';
import type { WicketDismissalSheet } from '../../src/components/scoring/WicketDismissalSheet';
import type { WideBallDialog } from '../../src/components/scoring/WideBallDialog';
import type {
  ConfirmNextBowlerDialog,
  EndOverConfirmDialog,
} from '../../src/components/scoring/cockpit/EndOverFlowDialogs';
import type { ScoringCockpit } from '../../src/components/scoring/cockpit/ScoringCockpit';
import type { SelectBatsmanDialog } from '../../src/components/scoring/cockpit/SelectBatsmanDialog';

interface SheetHandle {
  present: () => void;
  presentIncoming?: () => void;
  dismiss: () => void;
}

/** Chronological "present:<Name>" / "dismiss:<Name>" log across all probes. */
export const sheetLog: string[] = [];

export interface Probe<P> {
  readonly name: string;
  readonly Component: ForwardRefExoticComponent<PropsWithoutRef<P> & RefAttributes<SheetHandle>>;
  /** Latest props; throws when the component is not mounted. */
  props: () => PropsWithoutRef<P>;
  isMounted: () => boolean;
  presentCount: () => number;
  reset: () => void;
}

function createProbe<P extends object>(name: string): Probe<P> {
  let latest: PropsWithoutRef<P> | null = null;
  let presents = 0;

  const Component = forwardRef<SheetHandle, P>(function ProbeComponent(props, ref) {
    latest = props;
    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          presents += 1;
          sheetLog.push(`present:${name}`);
          const onOpen: unknown = Reflect.get(props, 'onOpen');
          if (typeof onOpen === 'function') onOpen();
        },
        presentIncoming: () => {
          presents += 1;
          sheetLog.push(`presentIncoming:${name}`);
          const onOpen: unknown = Reflect.get(props, 'onOpen');
          if (typeof onOpen === 'function') onOpen();
        },
        dismiss: () => {
          sheetLog.push(`dismiss:${name}`);
        },
      }),
      [props],
    );
    useEffect(
      () => () => {
        latest = null;
      },
      [],
    );
    return null;
  });
  Component.displayName = `Probe(${name})`;

  return {
    name,
    Component,
    props: () => {
      if (!latest) throw new Error(`${name} is not mounted`);
      return latest;
    },
    isMounted: () => latest != null,
    presentCount: () => presents,
    reset: () => {
      latest = null;
      presents = 0;
    },
  };
}

export const probes = {
  // Mobile scoring UI
  LiveScoringHeader: createProbe<ComponentProps<typeof LiveScoringHeader>>('LiveScoringHeader'),
  LiveScoringPlayerCards:
    createProbe<ComponentProps<typeof LiveScoringPlayerCards>>('LiveScoringPlayerCards'),
  LiveScoringKeypad: createProbe<ComponentProps<typeof LiveScoringKeypad>>('LiveScoringKeypad'),
  ScoringSaveStatusBar:
    createProbe<ComponentProps<typeof ScoringSaveStatusBar>>('ScoringSaveStatusBar'),
  // Cockpit
  ScoringCockpit: createProbe<ComponentProps<typeof ScoringCockpit>>('ScoringCockpit'),
  EndOverConfirmDialog:
    createProbe<ComponentProps<typeof EndOverConfirmDialog>>('EndOverConfirmDialog'),
  ConfirmNextBowlerDialog:
    createProbe<ComponentProps<typeof ConfirmNextBowlerDialog>>('ConfirmNextBowlerDialog'),
  SelectBatsmanDialog:
    createProbe<ComponentProps<typeof SelectBatsmanDialog>>('SelectBatsmanDialog'),
  // Sheets / dialogs mounted in both modes
  WicketDismissalSheet:
    createProbe<ComponentProps<typeof WicketDismissalSheet>>('WicketDismissalSheet'),
  CatchDropFielderPicker:
    createProbe<ComponentProps<typeof CatchDropFielderPicker>>('CatchDropFielderPicker'),
  ByesDialog: createProbe<ComponentProps<typeof ByesDialog>>('ByesDialog'),
  LegByesDialog: createProbe<ComponentProps<typeof LegByesDialog>>('LegByesDialog'),
  WideBallDialog: createProbe<ComponentProps<typeof WideBallDialog>>('WideBallDialog'),
  NoBallDialog: createProbe<ComponentProps<typeof NoBallDialog>>('NoBallDialog'),
  BonusRunsDialog: createProbe<ComponentProps<typeof BonusRunsDialog>>('BonusRunsDialog'),
  MoreOptionsModal: createProbe<ComponentProps<typeof MoreOptionsModal>>('MoreOptionsModal'),
  PenaltyRunsDialog: createProbe<ComponentProps<typeof PenaltyRunsDialog>>('PenaltyRunsDialog'),
  ShortRunDialog: createProbe<ComponentProps<typeof ShortRunDialog>>('ShortRunDialog'),
  ChangeTargetDialog: createProbe<ComponentProps<typeof ChangeTargetDialog>>('ChangeTargetDialog'),
  ChangeOversDialog: createProbe<ComponentProps<typeof ChangeOversDialog>>('ChangeOversDialog'),
  ChangeTargetBlockedDialog: createProbe<ComponentProps<typeof ChangeTargetBlockedDialog>>(
    'ChangeTargetBlockedDialog',
  ),
  EndInningsConfirmDialog:
    createProbe<ComponentProps<typeof EndInningsConfirmDialog>>('EndInningsConfirmDialog'),
  ScoringNotAllowedDialog:
    createProbe<ComponentProps<typeof ScoringNotAllowedDialog>>('ScoringNotAllowedDialog'),
  ScorerRevokedDialog:
    createProbe<ComponentProps<typeof ScorerRevokedDialog>>('ScorerRevokedDialog'),
  // Chrome with no scoring behaviour
  ScreenHeader: createProbe<{ trailing?: unknown }>('ScreenHeader'),
  Inert: createProbe<object>('Inert'),
};

export type ProbeName = keyof typeof probes;

/** Module-shaped object for a jest.mock factory: { ExportName: probe component }. */
export function probeModule(...names: ProbeName[]): Record<string, unknown> {
  return Object.fromEntries(names.map((name) => [name, probes[name].Component]));
}

/** Like {@link probeModule}, plus each `Cockpit<Name>` modal export mapped to the same probe. */
export function cockpitProbeModule(...names: ProbeName[]): Record<string, unknown> {
  return Object.fromEntries(
    names.flatMap((name) => [
      [name, probes[name].Component],
      [`Cockpit${name}`, probes[name].Component],
    ]),
  );
}

/** Mock exports that render nothing and are never asserted on. */
export function inertModule(...exportNames: string[]): Record<string, unknown> {
  return Object.fromEntries(exportNames.map((name) => [name, probes.Inert.Component]));
}

export function resetProbes(): void {
  sheetLog.length = 0;
  for (const probe of Object.values(probes)) probe.reset();
}
