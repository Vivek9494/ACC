/**
 * Renders the real cockpit live-scoring route (app/matches/[matchId]/score.tsx)
 * against FakeScoringServer, with every child component replaced by a probe.
 * All scoring decisions under test are the route's own (+ useLiveScoring).
 */
import type { NoBallDeliverySelection } from '@acc/api-client';
import type { ScoringSaveStatus } from '@acc/scoring';
import {
  WicketFlowType,
  type MoreOptionsAction,
  type WicketConfirmOutcome,
  type WicketDismissalResult,
} from '@acc/scoring-ui';
import {
  DismissalType,
  type ExtrasBreakdown,
  type InningsScorecard,
  type RecordDeliveryRequest,
} from '@acc/types';
import { act, render } from '@testing-library/react-native';
import { Platform } from 'react-native';

import LiveScoringScreen from '../../app/matches/[matchId]/score';
import * as api from '@acc/scoring/testing/api-client-mock';
import { resetRouterMock, router, setSearchParams, triggerFocus } from '../mocks/expo-router';
import { FakeScoringServer, MATCH_ID } from '@acc/scoring/testing/fake-scoring-server';
import { probes, resetProbes, sheetLog } from './probes';

jest.mock('@acc/api-client', () => jest.requireActual('@acc/scoring/testing/api-client-mock'));
jest.mock('../../src/lib/auth-context', () => jest.requireActual('../mocks/auth-context'));
jest.mock('../../src/lib/confirm-destructive-delete', () => ({
  confirmDestructiveDeleteAlert: jest.fn(),
}));

jest.mock('@acc/ui/Text', () => ({ Text: jest.requireActual<typeof import('react-native')>('react-native').Text }));
jest.mock('@acc/ui/Button', () => jest.requireActual<typeof import('./probes')>('./probes').inertModule('Button'));
jest.mock('../../src/components/ui/CockpitHeader', () =>
  jest.requireActual<typeof import('./probes')>('./probes').inertModule('CockpitHeader'),
);

jest.mock('@acc/scoring-ui', () => ({
  ...jest.requireActual('@acc/scoring-ui'),
  ...jest.requireActual<typeof import('./probes')>('./probes').scoringUiProbes(),
}));

jest.mock('../../src/components/scoring/cockpit/ScoringCockpit', () =>
  jest.requireActual<typeof import('./probes')>('./probes').probeModule('ScoringCockpit'),
);
jest.mock('../../src/components/scoring/cockpit/EndOverFlowDialogs', () => ({
  ...jest.requireActual('../../src/components/scoring/cockpit/EndOverFlowDialogs'),
  ...jest.requireActual<typeof import('./probes')>('./probes').probeModule('ConfirmNextBowlerDialog', 'EndOverConfirmDialog'),
}));
jest.mock('../../src/components/scoring/cockpit/SelectBatsmanDialog', () =>
  jest.requireActual<typeof import('./probes')>('./probes').probeModule('SelectBatsmanDialog'),
);
jest.mock('../../src/components/scoring/cockpit/CockpitSettingsModal', () =>
  jest.requireActual<typeof import('./probes')>('./probes').inertModule('CockpitSettingsHeaderButton', 'CockpitSettingsModal'),
);
jest.mock('../../src/components/scoring/cockpit/CockpitHeaderMenus', () =>
  jest.requireActual<typeof import('./probes')>('./probes').inertModule('CockpitHeaderMenus'),
);
jest.mock('../../src/components/scoring/cockpit/CockpitLogoutHeaderButton', () =>
  jest.requireActual<typeof import('./probes')>('./probes').inertModule('CockpitLogoutHeaderButton'),
);
jest.mock('../../src/components/scoring/cockpit/ObsConnectionSettingsModal', () =>
  jest.requireActual<typeof import('./probes')>('./probes').inertModule('ObsConnectionSettingsModal'),
);

export type Mode = 'cockpit';
export const MODES: Mode[] = ['cockpit'];

export interface ScoreView {
  /** "runs/wickets" of the live innings. */
  score: string;
  overs: string;
  striker: string | null;
  nonStriker: string | null;
  bowler: string | null;
  /** Batter figures "runs(balls)" by id, for everyone who has batted. */
  batters: Record<string, string>;
  /** Live bowler figures "overs-runs-wickets". */
  bowlerFigures: string | null;
  extras: ExtrasBreakdown;
  /** Overs-strip codes for the whole innings, oldest first. */
  balls: string[];
  prompt: string | null;
  error: string | null;
  keypadDisabled: boolean;
  saveStatus: ScoringSaveStatus | null;
  inningsSequence: number;
  closed: boolean;
}

/** What the last driver action opened. */
export interface Opened {
  sheets: string[];
  /** The cockpit never pushes a route; kept so "no route" stays asserted. */
  route: string | null;
  cockpitDialogs: string[];
}

let restorePlatform: (() => void) | null = null;

afterEach(() => {
  restorePlatform?.();
  restorePlatform = null;
});

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Screen did not pass a ${what} handler`);
  return value;
}

async function settle(ms = 0): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }
}

function installServer(server: FakeScoringServer): void {
  api.resetApiMock();
  api.enterScoringSession.mockImplementation(async () => ({ ok: true }));
  api.getMatch.mockImplementation(async () => server.getMatch());
  api.getScorecard.mockImplementation(async () => server.getScorecard());
  api.recordDelivery.mockImplementation(async (_m, inningsId, body) =>
    server.recordDelivery(inningsId, body),
  );
  api.undoLastDelivery.mockImplementation(async (_m, inningsId, body) =>
    server.undoLastDelivery(inningsId, body),
  );
  api.setInningsParticipants.mockImplementation(async (_m, inningsId, body) =>
    server.setInningsParticipants(inningsId, body),
  );
  api.endInnings.mockImplementation(async (_m, inningsId, body) =>
    server.endInnings(inningsId, body),
  );
}

export function wicket(
  flowType: WicketFlowType,
  fields: Partial<WicketDismissalResult> & Pick<WicketDismissalResult, 'dismissedId'>,
): WicketDismissalResult {
  const dismissalType: Record<WicketFlowType, DismissalType> = {
    BOWLED: DismissalType.Bowled,
    CAUGHT: DismissalType.Caught,
    STUMPED: DismissalType.Stumped,
    LBW: DismissalType.Lbw,
    RUN_OUT: DismissalType.RunOut,
    HIT_WICKET: DismissalType.HitWicket,
    RETIRED: DismissalType.RetiredOut,
    MANKAD: DismissalType.RunOut,
  };
  // Same defaults the wicket dialog sends (it never sets batsmenCrossed).
  return {
    flowType,
    dismissalType: dismissalType[flowType],
    fielderId: null,
    fielder2Id: null,
    runsBat: 0,
    batsmenCrossed: false,
    isRetiredHurt: false,
    ...fields,
  };
}

export interface ScoreDriver {
  mode: Mode;
  server: FakeScoringServer;
  view: () => ScoreView;
  opened: () => Opened;
  runs: (runs: number) => Promise<void>;
  wide: (ranPortion?: number) => Promise<void>;
  noBall: (selection: NoBallDeliverySelection) => Promise<void>;
  bye: (runs: number) => Promise<void>;
  legBye: (runs: number) => Promise<void>;
  /** Open the wicket dialog and confirm `result`; returns what the dialog would do next. */
  wicket: (result: WicketDismissalResult) => Promise<WicketConfirmOutcome>;
  /** Wicket dialog's next-batter step. */
  incoming: (userId: string) => Promise<void>;
  undo: () => Promise<void>;
  catchDrop: (fielderId: string) => Promise<void>;
  bonus: (runs: number) => Promise<void>;
  more: (action: MoreOptionsAction) => Promise<void>;
  shortRun: (runsRun: number, runsShort: number) => Promise<void>;
  penalty: (teamId: string) => Promise<void>;
  /** Confirm the Next Bowler dialog. */
  chooseNextBowler: (bowlerId: string) => Promise<void>;
  endOverYes: () => Promise<void>;
  endOverNo: () => Promise<void>;
  cancelNextBowler: () => Promise<void>;
  confirmEndInnings: () => Promise<void>;
  retrySave: () => Promise<void>;
  discardSave: () => Promise<void>;
  /** Re-run the screen's focus effect. */
  refocus: () => Promise<void>;
  /** Tap the Play Control bowler field. */
  pickBowler: () => Promise<void>;
  /** Tap the crease prompt to open Next batter (wicket dialog). */
  openIncomingBatterPrompt: () => Promise<void>;
}

export async function renderScoreScreen(
  mode: Mode,
  server: FakeScoringServer,
): Promise<ScoreDriver> {
  resetProbes();
  resetRouterMock();
  installServer(server);
  setSearchParams({ matchId: MATCH_ID });
  const replaced = jest.replaceProperty(Platform, 'OS', 'web');
  restorePlatform = () => replaced.restore();

  render(<LiveScoringScreen />);
  await settle();

  const cockpit = () => probes.ScoringCockpit.props();

  async function step(action: () => unknown, waitMs = 0): Promise<void> {
    sheetLog.length = 0;
    router.push.mockClear();
    try {
      await act(async () => {
        await action();
      });
    } finally {
      await settle(waitMs);
    }
  }

  function liveInnings(): InningsScorecard {
    const inn = cockpit().innings;
    if (!inn) throw new Error('No live innings on screen');
    return inn;
  }

  function view(): ScoreView {
    const inn = liveInnings();
    const { strikerId, nonStrikerId, bowlerId } = cockpit();
    const bowlerCard = inn.bowlers.find((b) => b.playerId === bowlerId);
    return {
      score: `${inn.runs}/${inn.wickets}`,
      overs: inn.oversText,
      striker: strikerId ?? null,
      nonStriker: nonStrikerId ?? null,
      bowler: bowlerId ?? null,
      batters: Object.fromEntries(inn.batters.map((b) => [b.playerId, `${b.runs}(${b.balls})`])),
      bowlerFigures: bowlerCard
        ? `${bowlerCard.oversText}-${bowlerCard.runsConceded}-${bowlerCard.wickets}`
        : null,
      extras: inn.extras,
      balls: inn.timeline.map((t) => t.code),
      prompt: cockpit().prompt,
      error: cockpit().error,
      keypadDisabled: cockpit().keypadDisabled,
      saveStatus: cockpit().saveStatus ?? null,
      inningsSequence: inn.sequence,
      closed: inn.closed,
    };
  }

  function opened(): Opened {
    const lastPush = router.push.mock.calls.at(-1)?.[0];
    const route =
      lastPush && typeof lastPush === 'object' && 'pathname' in lastPush
        ? String(Reflect.get(lastPush, 'pathname'))
        : null;
    const cockpitDialogs: string[] = [];
    if (probes.EndOverConfirmDialog.isMounted() && probes.EndOverConfirmDialog.props().visible) {
      cockpitDialogs.push('EndOverConfirm');
    }
    if (probes.ConfirmNextBowlerDialog.isMounted() && probes.ConfirmNextBowlerDialog.props().visible) {
      cockpitDialogs.push('ConfirmNextBowler');
    }
    if (probes.SelectBatsmanDialog.isMounted() && probes.SelectBatsmanDialog.props().visible) {
      cockpitDialogs.push('SelectBatsman');
    }
    return {
      sheets: sheetLog
        .filter((e) => e.startsWith('present:'))
        .map((e) => e.slice('present:'.length)),
      route,
      cockpitDialogs,
    };
  }

  async function wicketStep(result: WicketDismissalResult): Promise<WicketConfirmOutcome> {
    let outcome: WicketConfirmOutcome | null = null;
    await step(() => cockpit().onWicket());
    if (probes.WicketDismissalSheet.presentCount() === 0)
      throw new Error('Wicket sheet did not open');
    await step(async () => {
      outcome = await probes.WicketDismissalSheet.props().onConfirmWicket(result);
    });
    if (!outcome) throw new Error('Wicket was not confirmed');
    return outcome;
  }

  return {
    mode,
    server,
    view,
    opened,
    runs: (n) => step(() => cockpit().onRuns(n, n === 4 || n === 6)),
    wide: (ran = 0) => step(() => cockpit().onWide(ran)),
    noBall: (selection) => step(() => cockpit().onNoBall(selection)),
    bye: (n) => step(() => cockpit().onBye(n)),
    legBye: (n) => step(() => cockpit().onLegBye(n)),
    wicket: wicketStep,
    incoming: (userId) => step(() => probes.WicketDismissalSheet.props().onConfirmIncoming(userId)),
    undo: () => step(() => cockpit().onUndo()),
    catchDrop: async (fielderId) => {
      await step(() => cockpit().onOpenCatchDrop());
      await step(() => probes.CatchDropFielderPicker.props().onConfirm(fielderId));
    },
    bonus: async (n) => {
      await step(() => cockpit().onOpenBonus());
      await step(() => probes.BonusRunsDialog.props().onSelect(n));
    },
    more: async (action) => {
      await step(() => cockpit().onOpenMore());
      // The modal host swaps More for its follow-up in the same update.
      await step(() => probes.MoreOptionsModal.props().onSelect(action));
    },
    shortRun: (runsRun, runsShort) =>
      step(() => probes.ShortRunDialog.props().onConfirm({ runsRun, runsShort })),
    penalty: (teamId) => step(() => probes.PenaltyRunsDialog.props().onConfirm(teamId)),
    chooseNextBowler: (bowlerId) =>
      step(() => probes.ConfirmNextBowlerDialog.props().onConfirm(bowlerId)),
    endOverYes: () => step(() => probes.EndOverConfirmDialog.props().onYes()),
    endOverNo: () => step(() => probes.EndOverConfirmDialog.props().onNo()),
    cancelNextBowler: () => step(() => probes.ConfirmNextBowlerDialog.props().onCancel()),
    confirmEndInnings: () => step(() => probes.EndInningsConfirmDialog.props().onConfirm()),
    retrySave: () => step(() => required(cockpit().onRetrySave, 'retry')()),
    discardSave: () => step(() => required(cockpit().onDiscardSave, 'discard')()),
    refocus: () => step(() => triggerFocus()),
    pickBowler: () => step(() => cockpit().onPickBowler()),
    openIncomingBatterPrompt: () =>
      step(() => {
        const open = cockpit().onPickIncomingBatter;
        if (!open) throw new Error('onPickIncomingBatter not wired');
        open();
      }),
  };
}

/** The last recordDelivery body the route sent (without expectedVersion). */
export function lastDeliveryBody(): Omit<RecordDeliveryRequest, 'expectedVersion'> {
  const call = api.recordDelivery.mock.calls.at(-1);
  if (!call) throw new Error('recordDelivery was not called');
  const body: Partial<Pick<RecordDeliveryRequest, 'expectedVersion'>> &
    Omit<RecordDeliveryRequest, 'expectedVersion'> = { ...call[2] };
  delete body.expectedVersion;
  return body;
}

export { api };
