/**
 * Renders the real live-scoring screen (app/matches/[matchId]/score.tsx) in
 * mobile or cockpit mode against FakeScoringServer, with every child component
 * replaced by a probe. All scoring decisions under test are score.tsx's own.
 */
import {
  DismissalType,
  type ExtrasBreakdown,
  type InningsScorecard,
  type RecordDeliveryRequest,
} from '@acc/types';
import { act, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import LiveScoringScreen from '../../app/matches/[matchId]/score';
import type { NoBallSelection } from '../../src/components/scoring/NoBallDialog';
import type { MoreOptionsAction } from '../../src/components/scoring/MoreOptionsModal';
import type { ScoringSaveStatus } from '../../src/components/scoring/ScoringSaveStatusBar';
import {
  WicketFlowType,
  type WicketConfirmOutcome,
  type WicketDismissalResult,
} from '../../src/components/scoring/WicketDismissalSheet';
import { setScoringPickResult } from '../../src/lib/scoring-pick-session';
import * as api from '@acc/scoring/testing/api-client-mock';
import { setViewportWidth } from '../mocks/desktop-layout';
import { resetRouterMock, router, setSearchParams, triggerFocus } from '../mocks/expo-router';
import { FakeScoringServer, MATCH_ID } from '@acc/scoring/testing/fake-scoring-server';
import { probes, resetProbes, sheetLog } from './probes';

jest.mock('@acc/api-client', () => require('@acc/scoring/testing/api-client-mock'));
jest.mock('../../src/lib/auth-context', () => require('../mocks/auth-context'));
jest.mock('../../src/lib/desktop-layout', () => require('../mocks/desktop-layout'));
jest.mock('../../src/lib/confirm-destructive-delete', () => ({
  confirmDestructiveDeleteAlert: jest.fn(),
}));

jest.mock('@acc/ui/Text', () => ({ Text: require('react-native').Text }));
jest.mock('@acc/ui/Button', () => require('./probes').inertModule('Button'));
jest.mock('../../src/components/ui/SegmentedControl', () =>
  require('./probes').inertModule('SegmentedControl'),
);
jest.mock('../../src/components/ui/ScreenHeader', () =>
  require('./probes').probeModule('ScreenHeader'),
);

jest.mock('../../src/components/scoring/BonusRunsDialog', () =>
  require('./probes').cockpitProbeModule('BonusRunsDialog'),
);
jest.mock('../../src/components/scoring/ByesDialog', () =>
  require('./probes').probeModule('ByesDialog'),
);
jest.mock('../../src/components/scoring/CatchDropFielderPicker', () =>
  require('./probes').cockpitProbeModule('CatchDropFielderPicker'),
);
jest.mock('../../src/components/scoring/LegByesDialog', () =>
  require('./probes').probeModule('LegByesDialog'),
);
jest.mock('../../src/components/scoring/LiveScoringHeader', () =>
  require('./probes').probeModule('LiveScoringHeader'),
);
jest.mock('../../src/components/scoring/LiveScoringKeypad', () =>
  require('./probes').probeModule('LiveScoringKeypad'),
);
jest.mock('../../src/components/scoring/LiveScoringPlayerCards', () =>
  require('./probes').probeModule('LiveScoringPlayerCards'),
);
jest.mock('@acc/scoring-ui', () => ({
  ...jest.requireActual('@acc/scoring-ui'),
  ...require('./probes').inertModule('LiveScoringScorecardTab', 'DroppedCatchCardSection'),
}));
jest.mock('../../src/components/scoring/MoreOptionsModal', () =>
  require('./probes').cockpitProbeModule('MoreOptionsModal'),
);
jest.mock('../../src/components/scoring/NoBallDialog', () =>
  require('./probes').probeModule('NoBallDialog'),
);
jest.mock('../../src/components/scoring/PenaltyRunsDialog', () =>
  require('./probes').cockpitProbeModule('PenaltyRunsDialog'),
);
jest.mock('../../src/components/scoring/ScorerRevokedDialog', () =>
  require('./probes').cockpitProbeModule('ScorerRevokedDialog'),
);
jest.mock('../../src/components/scoring/ScoringAdminDialogs', () =>
  require('./probes').cockpitProbeModule(
    'ChangeOversDialog',
    'ChangeTargetBlockedDialog',
    'ChangeTargetDialog',
    'EndInningsConfirmDialog',
    'ScoringNotAllowedDialog',
  ),
);
jest.mock('../../src/components/scoring/ScoringSaveStatusBar', () =>
  require('./probes').probeModule('ScoringSaveStatusBar'),
);
jest.mock('../../src/components/scoring/ShortRunDialog', () =>
  require('./probes').cockpitProbeModule('ShortRunDialog'),
);
jest.mock('../../src/components/scoring/WideBallDialog', () =>
  require('./probes').probeModule('WideBallDialog'),
);
jest.mock('../../src/components/scoring/WicketDismissalSheet', () => {
  const { probeModule, probes } = jest.requireActual<typeof import('./probes')>('./probes');
  return {
    ...jest.requireActual('../../src/components/scoring/WicketDismissalSheet'),
    ...probeModule('WicketDismissalSheet'),
    WicketDismissalModal: probes.WicketDismissalSheet.Component,
  };
});

jest.mock('../../src/components/scoring/cockpit/ScoringCockpit', () =>
  require('./probes').probeModule('ScoringCockpit'),
);
jest.mock('../../src/components/scoring/cockpit/EndOverFlowDialogs', () => ({
  ...jest.requireActual('../../src/components/scoring/cockpit/EndOverFlowDialogs'),
  ...require('./probes').probeModule('ConfirmNextBowlerDialog', 'EndOverConfirmDialog'),
}));
jest.mock('../../src/components/scoring/cockpit/SelectBatsmanDialog', () =>
  require('./probes').probeModule('SelectBatsmanDialog'),
);
jest.mock('../../src/components/scoring/cockpit/CockpitSettingsModal', () =>
  require('./probes').inertModule('CockpitSettingsHeaderButton', 'CockpitSettingsModal'),
);
jest.mock('../../src/components/scoring/cockpit/CockpitHeaderMenus', () =>
  require('./probes').inertModule('CockpitHeaderMenus'),
);
jest.mock('../../src/components/scoring/cockpit/CockpitLogoutHeaderButton', () =>
  require('./probes').inertModule('CockpitLogoutHeaderButton'),
);
jest.mock('../../src/components/scoring/cockpit/ObsConnectionSettingsModal', () =>
  require('./probes').inertModule('ObsConnectionSettingsModal'),
);

export type Mode = 'mobile' | 'cockpit';
export const MODES: Mode[] = ['mobile', 'cockpit'];

/** Banner copy the mobile screen renders as plain text (cockpit gets it as `prompt`). */
const MOBILE_BANNERS = [
  'Super Over — select batters and bowler (2 wickets ends the innings)',
  'Select opening batters and bowler to start scoring',
  'Select opening batters and bowler for the chase',
  'Select incoming batter',
  'Select next bowler',
  'Target reached',
  'Innings complete',
];

function isMobileScoringPrompt(text: string): boolean {
  return MOBILE_BANNERS.includes(text) || text.startsWith('All out —');
}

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
  // Same defaults WicketDismissalSheet sends (it never sets batsmenCrossed).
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
  noBall: (selection: NoBallSelection) => Promise<void>;
  bye: (runs: number) => Promise<void>;
  legBye: (runs: number) => Promise<void>;
  /** Open the wicket sheet and confirm `result`; returns what the sheet would do next. */
  wicket: (result: WicketDismissalResult) => Promise<WicketConfirmOutcome>;
  /** Wicket sheet's next-batter step. */
  incoming: (userId: string) => Promise<void>;
  undo: () => Promise<void>;
  catchDrop: (fielderId: string) => Promise<void>;
  bonus: (runs: number) => Promise<void>;
  more: (action: MoreOptionsAction) => Promise<void>;
  shortRun: (runsRun: number, runsShort: number) => Promise<void>;
  penalty: (teamId: string) => Promise<void>;
  /** Mobile: return from the select-bowler route. Cockpit: confirm Next Bowler dialog. */
  chooseNextBowler: (bowlerId: string) => Promise<void>;
  endOverYes: () => Promise<void>;
  endOverNo: () => Promise<void>;
  cancelNextBowler: () => Promise<void>;
  confirmEndInnings: () => Promise<void>;
  retrySave: () => Promise<void>;
  discardSave: () => Promise<void>;
  /** Re-run the screen's focus effect (returning from another route). */
  refocus: () => Promise<void>;
  /** Cockpit only: tap the Play Control bowler field. */
  pickBowler: () => Promise<void>;
  /** Tap crease / prompt to open Next batter (wicket sheet), both modes. */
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
  setViewportWidth(mode === 'cockpit' ? 1440 : 390);
  if (mode === 'cockpit') {
    const replaced = jest.replaceProperty(Platform, 'OS', 'web');
    restorePlatform = () => replaced.restore();
  }

  render(<LiveScoringScreen />);
  await settle();

  const cockpit = () => probes.ScoringCockpit.props();
  const keypad = () => probes.LiveScoringKeypad.props();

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
    const inn = mode === 'cockpit' ? cockpit().innings : probes.LiveScoringHeader.props().innings;
    if (!inn) throw new Error('No live innings on screen');
    return inn;
  }

  function renderedTexts(): string[] {
    const out: string[] = [];
    const walk = (node: unknown): void => {
      if (typeof node === 'string') {
        out.push(node);
      } else if (Array.isArray(node)) {
        node.forEach(walk);
      } else if (node && typeof node === 'object' && 'children' in node) {
        walk(Reflect.get(node, 'children'));
      }
    };
    walk(screen.toJSON());
    return out;
  }

  function view(): ScoreView {
    const inn = liveInnings();
    const ids =
      mode === 'cockpit'
        ? {
            striker: cockpit().strikerId,
            nonStriker: cockpit().nonStrikerId,
            bowler: cockpit().bowlerId,
          }
        : {
            striker: probes.LiveScoringPlayerCards.props().onStrikePlayerId ?? null,
            nonStriker: probes.LiveScoringPlayerCards.props().nonStrikerPlayerId ?? null,
            bowler: probes.LiveScoringPlayerCards.props().bowlerId,
          };
    const bowlerCard = inn.bowlers.find((b) => b.playerId === ids.bowler);
    const texts = renderedTexts();
    const banners = texts.filter(isMobileScoringPrompt);
    const mobileError = texts.find((t) => !isMobileScoringPrompt(t)) ?? null;
    return {
      score: `${inn.runs}/${inn.wickets}`,
      overs: inn.oversText,
      striker: ids.striker ?? null,
      nonStriker: ids.nonStriker ?? null,
      bowler: ids.bowler ?? null,
      batters: Object.fromEntries(inn.batters.map((b) => [b.playerId, `${b.runs}(${b.balls})`])),
      bowlerFigures: bowlerCard
        ? `${bowlerCard.oversText}-${bowlerCard.runsConceded}-${bowlerCard.wickets}`
        : null,
      extras: inn.extras,
      balls: inn.timeline.map((t) => t.code),
      // One banner only — join kept for accidental multi-prompt regressions.
      prompt:
        mode === 'cockpit' ? cockpit().prompt : banners.length > 0 ? banners.join(' | ') : null,
      error: mode === 'cockpit' ? cockpit().error : mobileError,
      keypadDisabled: mode === 'cockpit' ? cockpit().keypadDisabled : keypad().disabled,
      saveStatus:
        (mode === 'cockpit' ? cockpit().saveStatus : probes.ScoringSaveStatusBar.props().status) ??
        null,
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
    if (mode === 'cockpit') {
      if (probes.EndOverConfirmDialog.isMounted() && probes.EndOverConfirmDialog.props().visible) {
        cockpitDialogs.push('EndOverConfirm');
      }
      if (
        probes.ConfirmNextBowlerDialog.isMounted() &&
        probes.ConfirmNextBowlerDialog.props().visible
      ) {
        cockpitDialogs.push('ConfirmNextBowler');
      }
      if (probes.SelectBatsmanDialog.isMounted() && probes.SelectBatsmanDialog.props().visible) {
        cockpitDialogs.push('SelectBatsman');
      }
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
    await step(() => (mode === 'cockpit' ? cockpit().onWicket() : keypad().onWicket()));
    if (probes.WicketDismissalSheet.presentCount() === 0)
      throw new Error('Wicket sheet did not open');
    await step(async () => {
      outcome = await probes.WicketDismissalSheet.props().onConfirmWicket(result);
    });
    if (!outcome) throw new Error('Wicket was not confirmed');
    return outcome;
  }

  async function bowlerFromRoute(bowlerId: string): Promise<void> {
    setScoringPickResult({ kind: 'bowler', userId: bowlerId });
    await step(() => triggerFocus());
  }

  return {
    mode,
    server,
    view,
    opened,
    runs: (n) =>
      step(() =>
        mode === 'cockpit'
          ? cockpit().onRuns(n, n === 4 || n === 6)
          : keypad().onRuns(n, n === 4 || n === 6),
      ),
    wide: async (ran = 0) => {
      if (mode === 'cockpit') return step(() => cockpit().onWide(ran));
      await step(() => keypad().onWide());
      await step(() => probes.WideBallDialog.props().onSelect(ran));
    },
    noBall: async (selection) => {
      if (mode === 'cockpit') {
        return step(() => cockpit().onNoBall(selection));
      }
      await step(() => keypad().onNoBall());
      await step(() => probes.NoBallDialog.props().onSelect(selection));
    },
    bye: async (n) => {
      if (mode === 'cockpit') return step(() => cockpit().onBye(n));
      await step(() => keypad().onBye());
      await step(() => probes.ByesDialog.props().onSelect(n));
    },
    legBye: async (n) => {
      if (mode === 'cockpit') return step(() => cockpit().onLegBye(n));
      await step(() => keypad().onLegBye());
      await step(() => probes.LegByesDialog.props().onSelect(n));
    },
    wicket: wicketStep,
    incoming: (userId) => step(() => probes.WicketDismissalSheet.props().onConfirmIncoming(userId)),
    undo: () => step(() => (mode === 'cockpit' ? cockpit().onUndo() : keypad().onUndo())),
    catchDrop: async (fielderId) => {
      await step(() => (mode === 'cockpit' ? cockpit().onOpenCatchDrop() : keypad().onCatchDrop()));
      await step(() => probes.CatchDropFielderPicker.props().onConfirm(fielderId));
    },
    bonus: async (n) => {
      await step(() => (mode === 'cockpit' ? cockpit().onOpenBonus() : keypad().onBonus()));
      await step(() => probes.BonusRunsDialog.props().onSelect(n));
    },
    more: async (action) => {
      await step(() => (mode === 'cockpit' ? cockpit().onOpenMore() : keypad().onMore()));
      // handleMoreSelect presents the follow-up sheet after a 50 ms gorhom hand-off.
      await step(() => probes.MoreOptionsModal.props().onSelect(action), 60);
    },
    shortRun: (runsRun, runsShort) =>
      step(() => probes.ShortRunDialog.props().onConfirm({ runsRun, runsShort })),
    penalty: (teamId) => step(() => probes.PenaltyRunsDialog.props().onConfirm(teamId)),
    chooseNextBowler: async (bowlerId) => {
      if (mode === 'cockpit')
        return step(() => probes.ConfirmNextBowlerDialog.props().onConfirm(bowlerId));
      return bowlerFromRoute(bowlerId);
    },
    endOverYes: () => step(() => probes.EndOverConfirmDialog.props().onYes()),
    endOverNo: () => step(() => probes.EndOverConfirmDialog.props().onNo()),
    cancelNextBowler: () => step(() => probes.ConfirmNextBowlerDialog.props().onCancel()),
    confirmEndInnings: () => step(() => probes.EndInningsConfirmDialog.props().onConfirm()),
    retrySave: () =>
      step(() =>
        required(
          mode === 'cockpit' ? cockpit().onRetrySave : probes.ScoringSaveStatusBar.props().onRetry,
          'retry',
        )(),
      ),
    discardSave: () =>
      step(() =>
        required(
          mode === 'cockpit'
            ? cockpit().onDiscardSave
            : probes.ScoringSaveStatusBar.props().onDiscard,
          'discard',
        )(),
      ),
    refocus: () => step(() => triggerFocus()),
    pickBowler: () => step(() => cockpit().onPickBowler()),
    openIncomingBatterPrompt: () =>
      step(() => {
        if (mode === 'cockpit') {
          const open = cockpit().onPickIncomingBatter;
          if (!open) throw new Error('onPickIncomingBatter not wired');
          open();
          return;
        }
        probes.LiveScoringPlayerCards.props().onOpenBatsmanPicker();
      }),
  };
}

/** The last recordDelivery body score.tsx sent (without expectedVersion). */
export function lastDeliveryBody(): Omit<RecordDeliveryRequest, 'expectedVersion'> {
  const call = api.recordDelivery.mock.calls.at(-1);
  if (!call) throw new Error('recordDelivery was not called');
  const { expectedVersion: _version, ...body } = call[2];
  return body;
}

export { api };
