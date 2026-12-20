/**
 * Stand-ins for the child components the cockpit score route renders. Each probe
 * records the latest props it received and, for dialogs, implements
 * present()/dismiss() the way the real hosted modals do (present → onOpen). Tests
 * drive the route by calling the callbacks a real dialog would call, and read
 * what the route passed down to assert on-screen state.
 *
 * Probe names match the mobile harness (e.g. `WicketDismissalSheet` probes
 * `WicketDismissalModal`) so the shared characterization expectations read the same.
 */
import type {
  BonusRunsModal,
  CatchDropFielderModal,
  ChangeOversModal,
  ChangeTargetBlockedModal,
  ChangeTargetModal,
  EndInningsConfirmModal,
  MoreOptionsModal,
  PenaltyRunsModal,
  ScorerRevokedModal,
  ScoringNotAllowedModal,
  ShortRunModal,
  WicketDismissalModal,
} from '@acc/scoring-ui';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  type ComponentProps,
  type ForwardRefExoticComponent,
  type PropsWithoutRef,
  type RefAttributes,
} from 'react';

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
  ScoringCockpit: createProbe<ComponentProps<typeof ScoringCockpit>>('ScoringCockpit'),
  EndOverConfirmDialog:
    createProbe<ComponentProps<typeof EndOverConfirmDialog>>('EndOverConfirmDialog'),
  ConfirmNextBowlerDialog:
    createProbe<ComponentProps<typeof ConfirmNextBowlerDialog>>('ConfirmNextBowlerDialog'),
  SelectBatsmanDialog:
    createProbe<ComponentProps<typeof SelectBatsmanDialog>>('SelectBatsmanDialog'),
  WicketDismissalSheet:
    createProbe<ComponentProps<typeof WicketDismissalModal>>('WicketDismissalSheet'),
  CatchDropFielderPicker:
    createProbe<ComponentProps<typeof CatchDropFielderModal>>('CatchDropFielderPicker'),
  BonusRunsDialog: createProbe<ComponentProps<typeof BonusRunsModal>>('BonusRunsDialog'),
  MoreOptionsModal: createProbe<ComponentProps<typeof MoreOptionsModal>>('MoreOptionsModal'),
  PenaltyRunsDialog: createProbe<ComponentProps<typeof PenaltyRunsModal>>('PenaltyRunsDialog'),
  ShortRunDialog: createProbe<ComponentProps<typeof ShortRunModal>>('ShortRunDialog'),
  ChangeTargetDialog: createProbe<ComponentProps<typeof ChangeTargetModal>>('ChangeTargetDialog'),
  ChangeOversDialog: createProbe<ComponentProps<typeof ChangeOversModal>>('ChangeOversDialog'),
  ChangeTargetBlockedDialog: createProbe<ComponentProps<typeof ChangeTargetBlockedModal>>(
    'ChangeTargetBlockedDialog',
  ),
  EndInningsConfirmDialog:
    createProbe<ComponentProps<typeof EndInningsConfirmModal>>('EndInningsConfirmDialog'),
  ScoringNotAllowedDialog:
    createProbe<ComponentProps<typeof ScoringNotAllowedModal>>('ScoringNotAllowedDialog'),
  ScorerRevokedDialog: createProbe<ComponentProps<typeof ScorerRevokedModal>>('ScorerRevokedDialog'),
  Inert: createProbe<object>('Inert'),
};

export type ProbeName = keyof typeof probes;

/** Module-shaped object for a jest.mock factory: { ExportName: probe component }. */
export function probeModule(...names: ProbeName[]): Record<string, unknown> {
  return Object.fromEntries(names.map((name) => [name, probes[name].Component]));
}

/** `@acc/scoring-ui` modal exports the score route mounts → their probes. */
export function scoringUiProbes(): Record<string, unknown> {
  return {
    WicketDismissalModal: probes.WicketDismissalSheet.Component,
    CatchDropFielderModal: probes.CatchDropFielderPicker.Component,
    BonusRunsModal: probes.BonusRunsDialog.Component,
    MoreOptionsModal: probes.MoreOptionsModal.Component,
    PenaltyRunsModal: probes.PenaltyRunsDialog.Component,
    ShortRunModal: probes.ShortRunDialog.Component,
    ChangeTargetModal: probes.ChangeTargetDialog.Component,
    ChangeOversModal: probes.ChangeOversDialog.Component,
    ChangeTargetBlockedModal: probes.ChangeTargetBlockedDialog.Component,
    EndInningsConfirmModal: probes.EndInningsConfirmDialog.Component,
    ScoringNotAllowedModal: probes.ScoringNotAllowedDialog.Component,
    ScorerRevokedModal: probes.ScorerRevokedDialog.Component,
  };
}

/** Mock exports that render nothing and are never asserted on. */
export function inertModule(...exportNames: string[]): Record<string, unknown> {
  return Object.fromEntries(exportNames.map((name) => [name, probes.Inert.Component]));
}

export function resetProbes(): void {
  sheetLog.length = 0;
  for (const probe of Object.values(probes)) probe.reset();
}
