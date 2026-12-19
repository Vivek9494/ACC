import type { LiveScoring, LiveScoringAdapters } from '@acc/scoring';
import { useEffect, useRef, useState } from 'react';

import type { MoreOptionsAction } from './MoreOptionsModal';

/** Imperative handle the screen drives (gorhom sheet today; any modal with present/dismiss). */
export type SheetHandle = { present: () => void; dismiss: () => void };

export type WicketSheetHandle = SheetHandle & {
  /** Open directly on the Next batter step (after a wicket when the sheet was closed). */
  presentIncoming: () => void;
};

export type ScoringSheet =
  | 'wicket'
  | 'wide'
  | 'noBall'
  | 'legByes'
  | 'byes'
  | 'bonus'
  | 'catchDrop'
  | 'more'
  | 'shortRun'
  | 'penalty'
  | 'changeTarget'
  | 'changeOvers'
  | 'changeTargetBlocked'
  | 'endInnings';

/** More menu and the sheets it hands off to — closed together. */
const MORE_FLOW_SHEETS = [
  'more',
  'shortRun',
  'penalty',
  'changeTarget',
  'changeOvers',
  'changeTargetBlocked',
] as const satisfies readonly ScoringSheet[];

const MORE_ACTION_SHEET = {
  END_INNINGS: 'endInnings',
  SHORT_RUN: 'shortRun',
  PENALTY: 'penalty',
  CHANGE_TARGET: 'changeTarget',
  CHANGE_OVERS: 'changeOvers',
} as const satisfies Record<MoreOptionsAction, ScoringSheet>;

const ALL_CLOSED: Record<ScoringSheet, boolean> = {
  wicket: false,
  wide: false,
  noBall: false,
  legByes: false,
  byes: false,
  bonus: false,
  catchDrop: false,
  more: false,
  shortRun: false,
  penalty: false,
  changeTarget: false,
  changeOvers: false,
  changeTargetBlocked: false,
  endInnings: false,
};

/**
 * The shared scoring sheets: refs, open flags (cockpit keyboard shortcuts), the More
 * hand-off and the end-innings auto-prompt. Call right after `useLiveScoring` so the
 * prompt effects run after the hook's own.
 *
 * `moreHandoffMs`: delay before presenting More's follow-up. 0 presents in the same
 * update, which the cockpit modal host shows as a content swap.
 */
export function useScoringSheets(scoring: LiveScoring, moreHandoffMs = 50) {
  const refs = {
    wicket: useRef<WicketSheetHandle>(null),
    bonus: useRef<SheetHandle>(null),
    legByes: useRef<SheetHandle>(null),
    byes: useRef<SheetHandle>(null),
    wide: useRef<SheetHandle>(null),
    noBall: useRef<SheetHandle>(null),
    catchDrop: useRef<SheetHandle>(null),
    more: useRef<SheetHandle>(null),
    shortRun: useRef<SheetHandle>(null),
    penalty: useRef<SheetHandle>(null),
    changeTarget: useRef<SheetHandle>(null),
    changeOvers: useRef<SheetHandle>(null),
    changeTargetBlocked: useRef<SheetHandle>(null),
    endInnings: useRef<SheetHandle>(null),
  };
  const [open, setOpen] = useState(ALL_CLOSED);
  /** Read synchronously by the hook (`isWicketSheetOpen`), before a re-render. */
  const wicketOpenRef = useRef(false);
  const endInningsPromptDismissedRef = useRef(false);

  function setSheets(names: readonly ScoringSheet[], value: boolean): void {
    setOpen((prev) => {
      if (names.every((name) => prev[name] === value)) return prev;
      const next = { ...prev };
      for (const name of names) next[name] = value;
      return next;
    });
  }

  function setSheetOpen(sheet: ScoringSheet, value: boolean): void {
    setSheets([sheet], value);
  }

  function closeMoreFlows(): void {
    setSheets(MORE_FLOW_SHEETS, false);
  }

  /**
   * Closing never opens Select Batsman: after a wicket the sheet owns the next-batter
   * step, so abandoning it leaves the crease empty until the scorer taps the bat icon.
   */
  function setWicketOpen(value: boolean): void {
    wicketOpenRef.current = value;
    setSheetOpen('wicket', value);
  }

  function openWicketSheet(): void {
    setWicketOpen(true);
    refs.wicket.current?.present();
  }

  /**
   * Called from More's onDismiss after the sheet has fully closed — present the
   * follow-up sheet so the hand-off is More slide-down → next slide-up.
   */
  function handleMoreSelect(action: MoreOptionsAction): void {
    setSheetOpen('more', false);
    const presentFollowUp = (): void => {
      if (action === 'CHANGE_TARGET' && !scoring.canChangeTarget) {
        refs.changeTargetBlocked.current?.present();
        return;
      }
      if (action === 'END_INNINGS') endInningsPromptDismissedRef.current = false;
      refs[MORE_ACTION_SHEET[action]].current?.present();
    };
    if (moreHandoffMs === 0) {
      presentFollowUp();
      return;
    }
    // Gorhom needs a beat after onDismiss before another modal present() sticks.
    setTimeout(presentFollowUp, moreHandoffMs);
  }

  function cancelEndInnings(): void {
    setSheetOpen('endInnings', false);
    // A manual End Innings cancelled mid-innings must not silence the all-out prompt later.
    endInningsPromptDismissedRef.current = scoring.inningsTransitionPending;
    closeMoreFlows();
  }

  function closeEndInnings(): void {
    setSheetOpen('endInnings', false);
    closeMoreFlows();
    refs.endInnings.current?.dismiss();
  }

  // After Cancel, keep the dialog dismissed while the end condition still holds.
  // If the scorer undoes out of it, clear the dismiss so it can auto-prompt again.
  useEffect(() => {
    if (!scoring.inningsTransitionPending) {
      endInningsPromptDismissedRef.current = false;
    }
  }, [scoring.inningsTransitionPending]);

  useEffect(() => {
    if (
      scoring.inningsTransitionPending &&
      !open.endInnings &&
      !scoring.working &&
      !endInningsPromptDismissedRef.current
    ) {
      refs.endInnings.current?.present();
    }
  }, [scoring.inningsTransitionPending, open.endInnings, scoring.working]);

  const adapters = {
    presentIncomingBatter: (): void => {
      setWicketOpen(true);
      refs.wicket.current?.presentIncoming();
    },
    isWicketSheetOpen: (): boolean => wicketOpenRef.current,
    presentInningsEnd: (): void => {
      endInningsPromptDismissedRef.current = false;
      refs.endInnings.current?.present();
    },
  } satisfies Partial<LiveScoringAdapters>;

  return {
    refs,
    open,
    anyOpen: Object.values(open).some(Boolean),
    setSheetOpen,
    closeMoreFlows,
    setWicketOpen,
    openWicketSheet,
    handleMoreSelect,
    cancelEndInnings,
    closeEndInnings,
    adapters,
  };
}

export type ScoringSheets = ReturnType<typeof useScoringSheets>;
