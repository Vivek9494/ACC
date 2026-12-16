import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';

import { ExtrasSheet, type ExtrasSheetHandle, type ExtrasSheetOption } from './ExtrasSheet';
import { SegmentedTabs } from '../ui/SegmentedTabs';

/** Off-the-bat runs on a no-ball (0 = plain Nb). */
export const NO_BALL_OFF_BAT_VALUES: readonly number[] = [0, 1, 2, 3, 4, 6] as const;

/** Completed leg-bye / bye runs on a no-ball. */
export const NO_BALL_EXTRA_VALUES = [1, 2, 3, 4, 6] as const;

export type NoBallBranch = 'OFF_BAT' | 'LEG_BYE' | 'BYE';

export type NoBallSelection =
  | { branch: 'OFF_BAT'; runsBat: number }
  | { branch: 'LEG_BYE'; legByeRuns: number }
  | { branch: 'BYE'; byeRuns: number };

export type NoBallDialogHandle = ExtrasSheetHandle;

export interface NoBallDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  onSelect: (selection: NoBallSelection) => void;
}

type Tab = NoBallBranch;

const TAB_OPTIONS = [
  { value: 'OFF_BAT' as const, label: 'Off Bat' },
  { value: 'LEG_BYE' as const, label: 'Leg Byes' },
  { value: 'BYE' as const, label: 'Byes' },
] as const;

function formatOffBatLabel(runsBat: number): string {
  return runsBat === 0 ? 'Nb' : `Nb+${runsBat}`;
}

function formatLegByeLabel(runs: number): string {
  return `${runs}L NB`;
}

function formatByeLabel(runs: number): string {
  return `${runs}B NB`;
}

/** No-ball picker — ExtrasSheet + SegmentedTabs for off-bat / leg-byes / byes (§12.1). */
export const NoBallDialog = forwardRef<NoBallDialogHandle, NoBallDialogProps>(
  function NoBallDialog({ onOpen, onCancel, onSelect }, ref): ReactElement {
    const sheetRef = useRef<ExtrasSheetHandle>(null);
    const [tab, setTab] = useState<Tab>('OFF_BAT');

    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          setTab('OFF_BAT');
          sheetRef.current?.present();
        },
        dismiss: () => sheetRef.current?.dismiss(),
      }),
      [],
    );

    const options: readonly ExtrasSheetOption<number>[] = useMemo(() => {
      if (tab === 'OFF_BAT') {
        return NO_BALL_OFF_BAT_VALUES.map((runsBat) => ({
          label: formatOffBatLabel(runsBat),
          value: runsBat,
        }));
      }
      if (tab === 'LEG_BYE') {
        return NO_BALL_EXTRA_VALUES.map((runs) => ({
          label: formatLegByeLabel(runs),
          value: runs,
        }));
      }
      return NO_BALL_EXTRA_VALUES.map((runs) => ({
        label: formatByeLabel(runs),
        value: runs,
      }));
    }, [tab]);

    const handleSelect = useCallback(
      (value: number) => {
        if (tab === 'OFF_BAT') {
          onSelect({ branch: 'OFF_BAT', runsBat: value });
          return;
        }
        if (tab === 'LEG_BYE') {
          onSelect({ branch: 'LEG_BYE', legByeRuns: value });
          return;
        }
        onSelect({ branch: 'BYE', byeRuns: value });
      },
      [onSelect, tab],
    );

    const handleOpen = useCallback(() => {
      setTab('OFF_BAT');
      onOpen?.();
    }, [onOpen]);

    return (
      <ExtrasSheet
        ref={sheetRef}
        title="No Ball"
        options={options}
        selectionKey={tab}
        onOpen={handleOpen}
        onCancel={onCancel}
        onSelect={(value) => handleSelect(Number(value))}
        headerSlot={
          <SegmentedTabs
            options={TAB_OPTIONS}
            value={tab}
            onChange={setTab}
            accessibilityLabel="No ball type"
          />
        }
      />
    );
  },
);
